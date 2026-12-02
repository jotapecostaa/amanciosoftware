/**
 * Executa a análise de um projeto, etapa por etapa, salvando o progresso:
 *
 *   1. mapa      — classifica as páginas (uma chamada)
 *   2. extracao  — lê as esquadrias bloco a bloco (cada bloco salvo na hora)
 *   3. imagens   — acha o desenho de cada código (até 5 páginas por consulta) e recorta
 * Extração e imagens fazem até 3 consultas ao mesmo tempo (cabe no limite por minuto
 * do plano grátis; se passar, o Gemini pede para esperar e a fila tenta de novo).
 *   4. regras    — mede pela escala, junta repetidos, cruza medidas, categorias e Suprema
 *
 * Se o Gemini avisar que o limite do DIA acabou, para e devolve "limite_diario";
 * a próxima execução continua do ponto onde parou. Resposta inválida da IA é
 * refeita uma vez; se falhar de novo, aquelas páginas viram um aviso "conferir".
 * Cancelada (`sinal`): o que estava no ar termina, mas nada mais é gravado.
 */
import { CATEGORIAS_PADRAO_EXCLUIDAS } from "../../data/categorias";
import { MEDIDAS_TIPICAS } from "../../data/medidasTipicas";
import { AJUSTE_CORRECOES, type Correcao } from "../aprendizado";
import { AJUSTE_MEMORIAS, memoriasQueValem, type Memoria } from "../memoria";
import { garantirMedida, type MedidaTipica } from "../regras/estimativa";
import { normalizarEsquadria } from "../dominio/consistencia";
import { esquadriaIaSchema } from "../dominio/esquemas";
import { itemVazio } from "../dominio/itemVazio";
import type { Caixa, Esquadria, Tipo } from "../dominio/tipos";
import { banco, type PaginaSalva, type ProgressoSalvo } from "../db/banco";
import * as repo from "../db/repositorio";
import { recortar as recortarReal } from "../pdf/recortar";
import { cruzar, herdarMedida, mesclarRepetidos } from "../regras/cruzamento";
import { calcularEscala, comprimentoCaixaPx, medidaPelaEscala, type EscalaPagina } from "../regras/escala";
import { lerConfigSuprema } from "../regras/configSuprema";
import { avaliarSuprema } from "../regras/suprema";
import type { Analisador, Bloco, EntradaAnalise, Progresso, RefPagina } from "./analisador";
import { LimiteDiarioError, comNovaTentativa } from "./fila";
import { caixasSchema, extracaoSoltaSchema, mapaSchema, type MapaProjeto } from "./respostas";

export interface OpcoesExecucao {
  recortar?: (imagem: Blob, caixa: Caixa) => Promise<Blob>;
  /** Páginas por bloco de extração. */
  tamanhoBloco?: number;
  sinal?: AbortSignal;
}

export type ResultadoExecucao = "concluido" | "limite_diario";

interface DadosProgresso {
  blocos: Bloco[];
}

/**
 * Páginas por parte da leitura. Parte grande = resposta enorme da IA (cada esquadria com
 * trecho e página de cada campo), que levava minutos e deixava a barra parada.
 */
const TAMANHO_BLOCO_PADRAO = 4;
/** Consultas ao Gemini ao mesmo tempo na extração e nas imagens. */
const CONSULTAS_SIMULTANEAS = 3;
/** Páginas por consulta no recorte dos desenhos (economiza a cota do dia). */
const PAGINAS_POR_RECORTE = 5;

const emLotes = <T,>(lista: T[], tamanho: number) =>
  Array.from({ length: Math.ceil(lista.length / tamanho) }, (_, i) => lista.slice(i * tamanho, (i + 1) * tamanho));

/**
 * Roda `fn` em até `limite` itens ao mesmo tempo. Num erro, não começa outros, espera
 * os que já estão no ar terminarem (e salvarem) e sobe o primeiro erro.
 */
async function emParalelo<T>(itens: T[], limite: number, fn: (item: T) => Promise<void>): Promise<void> {
  let proximo = 0;
  let falha: { erro: unknown } | undefined;
  const trabalhar = async () => {
    while (!falha && proximo < itens.length) {
      const item = itens[proximo++]!;
      try {
        await fn(item);
      } catch (erro) {
        falha ??= { erro };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhar));
  if (falha) throw falha.erro;
}

const chavePagina = (p: RefPagina) => `${p.arquivoId}:${p.pagina}`;

/** Lista legível de páginas: "página 1" ou "páginas 1, 2 e 3". */
function descreverPaginas(paginas: RefPagina[]): string {
  const nums = paginas.map((p) => p.pagina);
  if (nums.length === 1) return `página ${nums[0]}`;
  return `páginas ${nums.slice(0, -1).join(", ")} e ${nums.at(-1)}`;
}

/**
 * Confere o mapa da IA com as páginas reais: página que ela esqueceu entra como "pode
 * ter esquadria" (é lida mesmo assim); página que não existe no projeto sai.
 * Sem isso, uma página esquecida nunca era lida, e um mapa vazio dava 0 itens.
 */
export function completarMapa(mapa: MapaProjeto | null, paginas: { arquivoId: string; numero: number }[]): MapaProjeto {
  const daIa = new Map((mapa?.paginas ?? []).map((p) => [chavePagina(p), p]));
  return {
    paginas: paginas.map(
      (p) => daIa.get(`${p.arquivoId}:${p.numero}`) ?? { arquivoId: p.arquivoId, pagina: p.numero, tipo: "outro", temEsquadria: true },
    ),
  };
}

/** Divide as páginas com esquadria em blocos; o quadro de esquadrias vai junto como contexto. */
export function montarBlocos(mapa: MapaProjeto, tamanho: number): Bloco[] {
  const ref = (p: MapaProjeto["paginas"][number]): RefPagina => ({ arquivoId: p.arquivoId, pagina: p.pagina });
  const relevantes = mapa.paginas.filter((p) => p.temEsquadria || p.tipo === "quadro");
  const lista = (relevantes.length > 0 ? relevantes : mapa.paginas).map(ref);
  const contexto = mapa.paginas.filter((p) => p.tipo === "quadro").map(ref);

  const blocos: Bloco[] = [];
  for (let i = 0; i < lista.length; i += tamanho) {
    const paginas = lista.slice(i, i + tamanho);
    const extra = contexto.filter((c) => !paginas.some((p) => chavePagina(p) === chavePagina(c)));
    blocos.push({ id: paginas.map(chavePagina).join(","), paginas, contexto: extra });
  }
  return blocos;
}

/**
 * Análise parada com partes maiores que o tamanho atual (ex.: de antes, com 10 páginas):
 * divide as partes ainda pendentes. null = nada a dividir.
 */
function dividirPendentes(p: ProgressoSalvo, tamanho: number): ProgressoSalvo | null {
  const { blocos } = p.dados as DadosProgresso;
  /** id da parte grande → as partes menores que a substituem. */
  const partes = new Map<string, Bloco[]>();
  for (const b of blocos) {
    if (!p.pendente.includes(b.id) || b.paginas.length <= tamanho) continue;
    partes.set(b.id, emLotes(b.paginas, tamanho).map((paginas) => ({ id: paginas.map(chavePagina).join(","), paginas, contexto: b.contexto })));
  }
  if (partes.size === 0) return null;
  const novos = blocos.flatMap((b) => partes.get(b.id) ?? [b]);
  const pendente = p.pendente.flatMap((id) => partes.get(id)?.map((b) => b.id) ?? [id]);
  return { ...p, total: novos.length, pendente, dados: { ...(p.dados as object), blocos: novos } };
}

/** Item de aviso quando a IA não conseguiu ler um bloco de páginas. */
function itemAviso(projetoId: string, bloco: Bloco, motivo: string): Esquadria {
  const primeira = bloco.paginas[0]!;
  return itemVazio(projetoId, motivo, { arquivoId: primeira.arquivoId, pagina: primeira.pagina });
}

/** Monta o que a IA recebe: arquivos originais + páginas renderizadas. */
async function montarEntrada(projetoId: string): Promise<EntradaAnalise> {
  const arquivos = await repo.listarArquivos(projetoId);
  const paginas = await repo.listarPaginas(projetoId);
  return {
    arquivos: arquivos.map(({ id, nome, mime, blob }) => ({ id, nome, mime, blob })),
    paginas: paginas.map(({ arquivoId, numero, imagem }) => ({ arquivoId, numero, imagem })),
    medidasTipicas: await repo.lerAjuste<MedidaTipica[]>("regras.medidas", MEDIDAS_TIPICAS),
    correcoes: await repo.lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []),
    memorias: memoriasQueValem(await repo.lerAjuste<Memoria[]>(AJUSTE_MEMORIAS, []), projetoId),
  };
}

/** Lê um bloco: até 2 tentativas de resposta válida. Itens ruins viram aviso. */
async function extrairBloco(
  analisador: Analisador,
  entrada: EntradaAnalise,
  bloco: Bloco,
  projetoId: string,
  sinal?: AbortSignal,
): Promise<Esquadria[]> {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const bruto = await comNovaTentativa(() => analisador.extrair(entrada, bloco, sinal));
    const lista = extracaoSoltaSchema.safeParse(bruto);
    if (!lista.success) continue;

    const itens: Esquadria[] = [];
    let ruins = 0;
    for (const cru of lista.data.itens) {
      const item = esquadriaIaSchema.safeParse(cru);
      if (!item.success) {
        ruins++;
        continue;
      }
      const e = normalizarEsquadria(item.data, projetoId);
      if (e.imagem.tipo === "projeto" && !e.imagem.origem) e.imagem = { tipo: "ilustrativa" };
      // Outro material confirmado: fica visível na revisão, mas fora da relação.
      if (e.material.valor === "outro" && e.material.status === "confirmado") e.incluido = false;
      itens.push(e);
    }
    if (ruins > 0) {
      itens.push(itemAviso(projetoId, bloco, `${ruins} esquadria(s) da ${descreverPaginas(bloco.paginas)} vieram incompletas da IA. Conferir à mão.`));
    }
    return itens;
  }
  return [itemAviso(projetoId, bloco, `A ${descreverPaginas(bloco.paginas)} não foi lida: a IA não devolveu dados válidos. Conferir essa parte do projeto à mão.`)];
}

/** Acha e recorta, numa consulta só, o desenho de cada item que aponta para as páginas do lote. Devolve os itens a gravar. */
async function processarImagensDoLote(
  analisador: Analisador,
  entrada: EntradaAnalise,
  chaves: string[],
  projetoId: string,
  recortar: NonNullable<OpcoesExecucao["recortar"]>,
  sinal?: AbortSignal,
): Promise<Esquadria[]> {
  const todos = await repo.listarItens(projetoId);
  const lote = chaves.flatMap((chave) => {
    const pagina = entrada.paginas.find((p) => `${p.arquivoId}:${p.numero}` === chave);
    const itens = todos.filter((e) => e.imagem.tipo === "projeto" && e.imagem.origem && chavePagina(e.imagem.origem) === chave);
    const codigos = [...new Set(itens.map((e) => e.codigo.valor).filter((c): c is string => !!c))];
    return pagina && itens.length ? [{ pagina, itens, codigos }] : [];
  });
  if (lote.length === 0) return [];

  const resposta = caixasSchema.safeParse(
    await comNovaTentativa(() => analisador.localizar(lote.map(({ pagina, codigos }) => ({ pagina, codigos })), sinal)),
  );
  /** "imagem:código" → caixa (o mesmo código pode estar em duas páginas do lote). */
  const caixas = new Map(resposta.success ? resposta.data.caixas.map((c) => [`${c.imagem}:${c.codigo}`, c.caixa as Caixa]) : []);

  const atualizados: Esquadria[] = [];
  for (const [i, { pagina, itens }] of lote.entries()) {
    for (const e of itens) {
      const caixa = e.codigo.valor ? caixas.get(`${i + 1}:${e.codigo.valor}`) : undefined;
      if (!caixa) {
        atualizados.push({ ...e, imagem: { tipo: "ilustrativa" } });
        continue;
      }
      const recorte = await recortar(pagina.imagem, caixa);
      atualizados.push({ ...e, imagem: { tipo: "projeto", origem: { ...e.imagem.origem!, caixa }, recorte } });
    }
  }
  return atualizados;
}

/**
 * Medida pela escala (método da régua): para item sem medida confirmada e com a
 * cota de referência e o vão localizados pela IA, o código faz a regra de três
 * (mais preciso que a conta da IA). A escala da página fica salva para a régua manual.
 */
async function medirPelasEscalas(itens: Esquadria[], paginas: PaginaSalva[], tabela: MedidaTipica[]): Promise<Esquadria[]> {
  const porId = new Map(paginas.map((p) => [p.id, p]));
  const escalasNovas = new Map<string, EscalaPagina>();
  const medidos = itens.map((e) => {
    const m = e.medicaoPlanta;
    const pagina = m && porId.get(`${m.arquivoId}:${m.pagina}`);
    if (!m || !pagina || e.medida.status === "confirmado") return e;
    const medida = medidaPelaEscala(m, pagina, e.tipo.valor, e.ambiente.valor, tabela);
    if (!medida) return e;
    const mmPorPx = calcularEscala(m.cota.mm, comprimentoCaixaPx(m.cota.caixa, pagina));
    if (mmPorPx && !pagina.escala && !escalasNovas.has(pagina.id)) escalasNovas.set(pagina.id, { mmPorPx, cotaMm: m.cota.mm, origem: "ia" });
    return { ...e, medida };
  });
  for (const [id, escala] of escalasNovas) await repo.salvarEscalaPagina(id, escala);
  return medidos;
}

/** Etapa final: escala, junta repetidos, cruza medidas, aplica categorias excluídas e Suprema. */
async function aplicarRegras(projetoId: string): Promise<void> {
  const { regras, pressao } = await lerConfigSuprema();
  const excluidas = new Set(await repo.lerAjuste<Tipo[]>("categorias.excluidas", CATEGORIAS_PADRAO_EXCLUIDAS));
  const tabela = await repo.lerAjuste<MedidaTipica[]>("regras.medidas", MEDIDAS_TIPICAS);
  const todos = await repo.listarItens(projetoId);
  // Ordem: escala da planta → medida do mesmo código em outra página → junta e cruza →
  // quem ainda ficar sem medida recebe a típica (todo item sai com medida).
  const medidos = herdarMedida(await medirPelasEscalas(todos, await repo.listarPaginas(projetoId), tabela));
  const finais = cruzar(mesclarRepetidos(medidos)).map((e) => garantirMedida(e, tabela)).map((e) => ({
    ...e,
    incluido: e.incluido && !(e.tipo.valor && excluidas.has(e.tipo.valor)),
    suprema: avaliarSuprema(e, regras, pressao),
  }));
  const manter = new Set(finais.map((e) => e.id));
  await banco.transaction("rw", banco.itens, async () => {
    await banco.itens.bulkDelete(todos.filter((e) => !manter.has(e.id)).map((e) => e.id));
    await banco.itens.bulkPut(finais);
  });
}

export async function executarAnalise(
  projetoId: string,
  analisador: Analisador,
  aoProgresso: (p: Progresso) => void,
  opcoes: OpcoesExecucao = {},
): Promise<ResultadoExecucao> {
  const { recortar = recortarReal, tamanhoBloco = TAMANHO_BLOCO_PADRAO, sinal } = opcoes;
  if (!(await repo.lerProjeto(projetoId))) throw new Error("Projeto não encontrado.");
  let progresso = await repo.lerProgresso(projetoId);
  // Já concluída: não lê de novo (duplicaria itens e gastaria a cota do Gemini).
  if (progresso?.etapa === "concluido") return "concluido";

  sinal?.throwIfAborted();
  await repo.atualizarProjeto(projetoId, { etapa: "analisando" });
  const entrada = await montarEntrada(projetoId);

  /** Cancelada (Parar ou projeto excluído): sobe AbortError antes de gravar qualquer coisa. */
  const vivo = () => sinal?.throwIfAborted();
  const salvar = async (p: ProgressoSalvo) => {
    vivo();
    progresso = p;
    await repo.gravarProgresso(p);
  };
  /** Marca pendentes como feitos (lê o progresso na hora: outras consultas terminam no meio). */
  const concluir = (chaves: string | string[]) => {
    const feitas = new Set([chaves].flat());
    const p = progresso!;
    return salvar({ ...p, concluido: p.concluido + feitas.size, pendente: p.pendente.filter((x) => !feitas.has(x)) });
  };
  /**
   * Itens de uma parte e "parte feita" gravados juntos (cancelar no meio não deixa itens
   * gravados com a parte ainda pendente, que seria lida de novo e duplicaria). Cancelada
   * antes (Parar, projeto excluído): não grava nada.
   */
  const gravarParte = (gravarItens: () => Promise<unknown>, chaves: string | string[]) =>
    banco.transaction("rw", banco.itens, banco.progresso, async () => {
      vivo();
      await gravarItens();
      await concluir(chaves);
    });

  try {
    // 1. Mapa (só na primeira vez; depois é reaproveitado)
    if (!progresso) {
      aoProgresso({ etapa: "mapa", concluido: 0, total: 1, mensagem: "Lendo as páginas do projeto" });
      const mapa = mapaSchema.safeParse(await comNovaTentativa(() => analisador.mapear(entrada, sinal)));
      const blocos = montarBlocos(completarMapa(mapa.success ? mapa.data : null, entrada.paginas), tamanhoBloco);
      await salvar({ projetoId, etapa: "extracao", concluido: 0, total: blocos.length, pendente: blocos.map((b) => b.id), dados: { blocos } });
    }

    // 2. Extração, bloco a bloco
    if (progresso!.etapa === "extracao") {
      const dividido = dividirPendentes(progresso!, tamanhoBloco);
      if (dividido) await salvar(dividido);
      const { blocos } = progresso!.dados as DadosProgresso;
      await emParalelo([...progresso!.pendente], CONSULTAS_SIMULTANEAS, async (id) => {
        const bloco = blocos.find((b) => b.id === id)!;
        const { concluido, total } = progresso!;
        aoProgresso({ etapa: "extracao", concluido, total, mensagem: `Lendo esquadrias da ${descreverPaginas(bloco.paginas)}` });
        const itens = await extrairBloco(analisador, entrada, bloco, projetoId, sinal);
        await gravarParte(() => repo.salvarItens(projetoId, itens), id);
      });
      const itens = await repo.listarItens(projetoId);
      const paginasComImagem = [
        ...new Set(itens.filter((e) => e.imagem.tipo === "projeto" && e.imagem.origem).map((e) => chavePagina(e.imagem.origem!))),
      ];
      await salvar({ ...progresso!, etapa: "imagens", concluido: 0, total: paginasComImagem.length, pendente: paginasComImagem });
    }

    // 3. Imagens das esquadrias
    if (progresso!.etapa === "imagens") {
      await emParalelo(emLotes([...progresso!.pendente], PAGINAS_POR_RECORTE), CONSULTAS_SIMULTANEAS, async (chaves) => {
        const { concluido, total } = progresso!;
        aoProgresso({ etapa: "imagens", concluido, total, mensagem: "Recortando os desenhos das esquadrias" });
        const itens = await processarImagensDoLote(analisador, entrada, chaves, projetoId, recortar, sinal);
        await gravarParte(() => banco.itens.bulkPut(itens), chaves);
      });
      await salvar({ ...progresso!, etapa: "regras", concluido: 0, total: 1, pendente: [] });
    }

    // 4. Regras
    aoProgresso({ etapa: "regras", concluido: 0, total: 1, mensagem: "Conferindo medidas e linha Suprema" });
    vivo();
    await aplicarRegras(projetoId);
    await salvar({ ...progresso!, etapa: "concluido", concluido: 1, total: 1, pendente: [] });
    await repo.atualizarProjeto(projetoId, { etapa: "revisao" });
    return "concluido";
  } catch (erro) {
    if (erro instanceof LimiteDiarioError) return "limite_diario";
    throw erro;
  }
}
