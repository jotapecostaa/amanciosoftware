/**
 * Executa as ações que o Deca pediu (funções puras, testadas):
 *  - alterar_item: muda campos de um item do projeto aberto, pelas mesmas regras da
 *    revisão (vira "confirmado" e "Editado", Suprema reavaliada);
 *  - lembrar / esquecer: mexe na memória.
 * Cada ação feita volta com o jeito de desfazer; a que não deu volta com o motivo.
 * Correção de modelo/tipo lido pela IA vira aprendizado, como na revisão.
 */
import { novaCorrecao, type Correcao } from "../../lib/aprendizado";
import { modeloWVetro } from "../../lib/dominio/modeloWVetro";
import { ROTULO_TIPO, type Esquadria, type Medida } from "../../lib/dominio/tipos";
import { formatarMedida } from "../../lib/formatos";
import { acrescentarMemoria, novaMemoria, type Memoria } from "../../lib/memoria";
import type { ConfigSuprema } from "../../lib/regras/configSuprema";
import { editarCampo, reavaliar } from "../revisao/edicao";
import type { AcaoDeca } from "./resposta";

export interface ContextoAcoes {
  projetoId: string | null;
  /** Itens do projeto aberto, na ordem da revisão. */
  itens: Esquadria[];
  memorias: Memoria[];
  suprema: ConfigSuprema;
}

export type Desfazer =
  /** `depois`: o item logo após a mudança (para saber o que o Deca mudou); `correcao`: a que foi para o aprendizado. */
  | { tipo: "item"; antes: Esquadria; depois: Esquadria; correcao?: Correcao }
  | { tipo: "lembrou"; id: string }
  | { tipo: "esqueceu"; memoria: Memoria };

type DesfazerItem = Extract<Desfazer, { tipo: "item" }>;

const iguais = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Campos que não contam como "mudança": a Suprema e o "Editado" são recalculados. */
const DERIVADOS = new Set<string>(["suprema", "editadoPorPessoa"]);

/**
 * Desfaz no item só o que o Deca mudou e que ninguém mexeu depois. Se nada mais mudou
 * desde a ação, volta exatamente como era.
 */
export function desfazerNoItem(atual: Esquadria, d: DesfazerItem, suprema: ConfigSuprema): Esquadria {
  const chaves = (Object.keys(d.depois) as (keyof Esquadria)[]).filter((k) => !DERIVADOS.has(k));
  const doDeca = chaves.filter((k) => !iguais(d.antes[k], d.depois[k]));
  const voltar = doDeca.filter((k) => iguais(atual[k], d.depois[k]));
  const mexeuDepois = chaves.some((k) => !iguais(atual[k], d.depois[k]));
  if (!mexeuDepois) return d.antes;
  const resultado: Record<string, unknown> = { ...atual };
  for (const k of voltar) resultado[k] = d.antes[k];
  return reavaliar(resultado as unknown as Esquadria, suprema);
}

/**
 * Leva para o item `atual` (como está no banco agora) só os campos que mudaram de
 * `de` para `para`. A resposta do Deca demora: o que a pessoa editou nesse meio-tempo fica.
 */
export function transportar(atual: Esquadria, de: Esquadria, para: Esquadria, suprema: ConfigSuprema): Esquadria {
  const mudaram = (Object.keys(para) as (keyof Esquadria)[]).filter((k) => !DERIVADOS.has(k) && !iguais(de[k], para[k]));
  if (mudaram.length === 0) return atual;
  const resultado: Record<string, unknown> = { ...atual };
  for (const k of mudaram) resultado[k] = para[k];
  return reavaliar(resultado as unknown as Esquadria, suprema);
}

export interface ResultadoAcao {
  ok: boolean;
  texto: string;
  desfazer?: Desfazer;
}

export interface Aplicado {
  /** Itens que mudaram, já no estado final. */
  itens: Esquadria[];
  /** Lista de memórias depois das ações. */
  memorias: Memoria[];
  correcoes: Correcao[];
  resultados: ResultadoAcao[];
}

/**
 * Como o Deca e a pessoa chamam cada item: o código quando ele é único no projeto,
 * senão a posição na lista ("#4"). "#n" sempre funciona.
 */
export function refsDosItens(itens: Esquadria[]): { ref: string; item: Esquadria }[] {
  const chave = (e: Esquadria) => e.codigo.valor?.trim().toUpperCase() || null;
  const vezes = new Map<string, number>();
  for (const e of itens) {
    const c = chave(e);
    if (c) vezes.set(c, (vezes.get(c) ?? 0) + 1);
  }
  return itens.map((item, i) => {
    const c = chave(item);
    return { ref: c && vezes.get(c) === 1 ? item.codigo.valor!.trim() : `#${i + 1}`, item };
  });
}

function acharItem(itens: Esquadria[], ref: string): Esquadria | undefined {
  const alvo = ref.trim().toUpperCase();
  const posicao = /^#(\d+)$/.exec(alvo);
  if (posicao) return itens[Number(posicao[1]) - 1];
  return refsDosItens(itens).find((r) => r.ref.toUpperCase() === alvo)?.item;
}

const MEDIDA_MIN = 100;
const MEDIDA_MAX = 20_000;
const medidaServe = (n: number | undefined) => n === undefined || (Number.isFinite(n) && n >= MEDIDA_MIN && n <= MEDIDA_MAX);

/** Aplica os campos pedidos num item. Devolve o item novo, o que mudou e o que não deu. */
function alterarItem(e: Esquadria, campos: NonNullable<AcaoDeca["campos"]>, suprema: ConfigSuprema) {
  let novo = e;
  const mudou: string[] = [];
  const naoDeu: string[] = [];
  const texto = (v: string | undefined) => (v?.trim() ? v.trim() : undefined);

  const modelo = texto(campos.modelo);
  if (modelo) {
    novo = editarCampo(novo, "modelo", modelo.toLocaleUpperCase("pt-BR"), suprema);
    mudou.push(`modelo ${modeloWVetro(novo)}`);
  }
  if (campos.tipo) {
    novo = editarCampo(novo, "tipo", campos.tipo, suprema);
    mudou.push(`tipo ${ROTULO_TIPO[campos.tipo].toLowerCase()}`);
  }
  const ambiente = texto(campos.ambiente);
  if (ambiente) {
    novo = editarCampo(novo, "ambiente", ambiente, suprema);
    mudou.push(`ambiente ${ambiente}`);
  }
  if (campos.quantidade !== undefined) {
    if (Number.isInteger(campos.quantidade) && campos.quantidade >= 1 && campos.quantidade <= 999) {
      novo = editarCampo(novo, "quantidade", campos.quantidade, suprema);
      mudou.push(`quantidade ${campos.quantidade}`);
    } else naoDeu.push(`quantidade ${campos.quantidade} não serve`);
  }
  if (campos.largura !== undefined || campos.altura !== undefined) {
    const atual = novo.medida.valor;
    const largura = campos.largura ?? atual?.largura;
    const altura = campos.altura ?? atual?.altura;
    if (!medidaServe(campos.largura) || !medidaServe(campos.altura)) naoDeu.push(`medida fora do normal (use mm, de ${MEDIDA_MIN} a ${MEDIDA_MAX})`);
    else if (!largura || !altura) naoDeu.push(`falta a ${largura ? "altura" : "largura"} para fechar a medida`);
    else {
      const medida: Medida = { largura: Math.round(largura), altura: Math.round(altura), referencia: atual?.referencia ?? "vao" };
      novo = editarCampo(novo, "medida", medida, suprema);
      mudou.push(`medida ${formatarMedida(medida)}`);
    }
  }
  const vidro = texto(campos.vidro);
  if (vidro) {
    novo = editarCampo(novo, "vidro", vidro, suprema);
    mudou.push(`vidro ${vidro}`);
  }
  if (campos.persiana) {
    novo = editarCampo(novo, "persiana", campos.persiana, suprema);
    mudou.push(campos.persiana === "sim" ? "com persiana integrada" : "sem persiana");
  }
  if (campos.naRelacao !== undefined && campos.naRelacao !== novo.incluido) {
    novo = { ...novo, incluido: campos.naRelacao, editadoPorPessoa: true };
    mudou.push(campos.naRelacao ? "voltou para a relação" : "saiu da relação");
  }
  return { novo, mudou, naoDeu };
}

export function aplicarAcoes(acoes: AcaoDeca[], ctx: ContextoAcoes): Aplicado {
  let itens = ctx.itens;
  let memorias = ctx.memorias;
  const originais = new Map<string, Esquadria>();
  const resultados: ResultadoAcao[] = [];

  for (const acao of acoes) {
    if (acao.tipo === "alterar_item") {
      if (!ctx.projetoId) {
        resultados.push({ ok: false, texto: "Abra um projeto para eu mudar os itens dele." });
        continue;
      }
      const ref = acao.item?.trim() ?? "";
      const antes = ref ? acharItem(itens, ref) : undefined;
      if (!antes) {
        resultados.push({ ok: false, texto: `Não achei o item ${ref || "pedido"} neste projeto.` });
        continue;
      }
      const { novo, mudou, naoDeu } = alterarItem(antes, acao.campos ?? {}, ctx.suprema);
      if (mudou.length) {
        if (!originais.has(antes.id)) originais.set(antes.id, antes);
        itens = itens.map((e) => (e.id === antes.id ? novo : e));
        const correcao = novaCorrecao(antes, novo);
        resultados.push({ ok: true, texto: `${ref}: ${mudou.join(" · ")}`, desfazer: { tipo: "item", antes, depois: novo, ...(correcao && { correcao }) } });
      }
      if (naoDeu.length || !mudou.length) resultados.push({ ok: false, texto: `${ref}: ${naoDeu.length ? naoDeu.join("; ") : "nada para mudar"}.` });
    } else if (acao.tipo === "lembrar") {
      const texto = acao.texto?.trim();
      if (!texto) continue;
      const doProjeto = acao.escopo === "projeto" && ctx.projetoId !== null;
      const m = novaMemoria(texto, doProjeto ? ctx.projetoId : null);
      memorias = acrescentarMemoria(memorias, m);
      resultados.push({ ok: true, texto: `Guardei${doProjeto ? " para este projeto" : ""}: ${texto}`, desfazer: { tipo: "lembrou", id: m.id } });
    } else {
      const memoria = memorias.find((m) => m.id === acao.memoria?.trim());
      if (!memoria) {
        resultados.push({ ok: false, texto: "Não achei essa memória para esquecer." });
        continue;
      }
      memorias = memorias.filter((m) => m.id !== memoria.id);
      resultados.push({ ok: true, texto: `Esqueci: ${memoria.texto}`, desfazer: { tipo: "esqueceu", memoria } });
    }
  }

  const mudados = itens.filter((e) => originais.has(e.id));
  const correcoes = mudados.flatMap((e) => novaCorrecao(originais.get(e.id)!, e) ?? []);
  return { itens: mudados, memorias, correcoes, resultados };
}
