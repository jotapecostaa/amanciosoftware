/**
 * Operações do banco local usadas pelas telas. As telas nunca falam com o
 * Dexie direto: passam por estas funções.
 */
import { AJUSTE_ENVIOS, semOsArquivos } from "../analise/enviosGemini";
import { AJUSTE_MEMORIAS, chaveConversa, semOProjeto, type Memoria } from "../memoria";
import type { Esquadria, Projeto } from "../dominio/tipos";
import type { EscalaPagina } from "../regras/escala";
import { banco, type ArquivoSalvo, type PaginaSalva, type ProgressoSalvo } from "./banco";

// ---------- Projetos ----------

/** Cria um projeto novo, ainda sem arquivos. */
export async function criarProjeto(dados: { cliente: string; numeroOrcamento: string }): Promise<Projeto> {
  const projeto: Projeto = {
    id: crypto.randomUUID(),
    cliente: dados.cliente.trim(),
    numeroOrcamento: dados.numeroOrcamento.trim(),
    criadoEm: new Date().toISOString(),
    etapa: "enviado",
    arquivos: [],
  };
  await banco.projetos.add(projeto);
  return projeto;
}

/** Projetos do mais recente para o mais antigo. */
export function listarProjetos(): Promise<Projeto[]> {
  return banco.projetos.orderBy("criadoEm").reverse().toArray();
}

export function lerProjeto(id: string): Promise<Projeto | undefined> {
  return banco.projetos.get(id);
}

export async function atualizarProjeto(id: string, parcial: Partial<Omit<Projeto, "id">>): Promise<void> {
  await banco.projetos.update(id, parcial);
}

/** Apaga o projeto e tudo que pertence a ele (inclusive as notas e a conversa do Deca e os PDFs anotados como enviados ao Google). */
export async function excluirProjeto(id: string): Promise<void> {
  await banco.transaction("rw", [banco.projetos, banco.arquivos, banco.paginas, banco.itens, banco.progresso, banco.ajustes], async () => {
    const memorias = (await banco.ajustes.get(AJUSTE_MEMORIAS))?.valor as Memoria[] | undefined;
    if (memorias) await banco.ajustes.put({ chave: AJUSTE_MEMORIAS, valor: semOProjeto(memorias, id) });
    await banco.ajustes.delete(chaveConversa(id));
    const arquivos = await banco.arquivos.where("projetoId").equals(id).primaryKeys();
    const envios = (await banco.ajustes.get(AJUSTE_ENVIOS))?.valor as Parameters<typeof semOsArquivos>[0] | undefined;
    if (envios) await banco.ajustes.put({ chave: AJUSTE_ENVIOS, valor: semOsArquivos(envios, arquivos) });
    await banco.paginas.where("arquivoId").anyOf(arquivos).delete();
    await banco.arquivos.bulkDelete(arquivos);
    await banco.itens.where("projetoId").equals(id).delete();
    await banco.progresso.delete(id);
    await banco.projetos.delete(id);
  });
}

/**
 * Prepara o projeto para ser lido de novo: apaga os itens (e as edições) e o progresso.
 * Arquivos, páginas e a escala da régua ficam; o que a IA aprendeu e a memória também.
 */
export async function recomecarAnalise(id: string): Promise<void> {
  await banco.transaction("rw", [banco.projetos, banco.itens, banco.progresso], async () => {
    await banco.itens.where("projetoId").equals(id).delete();
    await banco.progresso.delete(id);
    await banco.projetos.update(id, { etapa: "enviado" });
  });
}

// ---------- Arquivos e páginas ----------

/** Guarda um arquivo enviado e o registra na lista do projeto. */
export async function salvarArquivo(projetoId: string, dados: Omit<ArquivoSalvo, "id" | "projetoId">): Promise<ArquivoSalvo> {
  const arquivo: ArquivoSalvo = { id: crypto.randomUUID(), projetoId, ...dados };
  await banco.transaction("rw", [banco.arquivos, banco.projetos], async () => {
    await banco.arquivos.add(arquivo);
    const projeto = await banco.projetos.get(projetoId);
    if (projeto) {
      const resumo = { id: arquivo.id, nome: arquivo.nome, paginas: arquivo.paginas };
      await banco.projetos.update(projetoId, { arquivos: [...projeto.arquivos, resumo] });
    }
  });
  return arquivo;
}

export function listarArquivos(projetoId: string): Promise<ArquivoSalvo[]> {
  return banco.arquivos.where("projetoId").equals(projetoId).toArray();
}

/** Guarda as páginas renderizadas de um arquivo. */
export async function salvarPaginas(arquivoId: string, paginas: Omit<PaginaSalva, "id" | "arquivoId">[]): Promise<void> {
  await banco.paginas.bulkAdd(paginas.map((p) => ({ ...p, id: `${arquivoId}:${p.numero}`, arquivoId })));
}

/** Guarda a escala da página (régua). */
export async function salvarEscalaPagina(paginaId: string, escala: EscalaPagina): Promise<void> {
  await banco.paginas.update(paginaId, { escala });
}

/** Páginas do projeto, na ordem dos arquivos enviados e do número da página. */
export async function listarPaginas(projetoId: string): Promise<PaginaSalva[]> {
  const projeto = await banco.projetos.get(projetoId);
  const ordem = new Map(projeto?.arquivos.map((a, i) => [a.id, i]));
  const ids = [...ordem.keys()];
  const paginas = await banco.paginas.where("arquivoId").anyOf(ids).toArray();
  return paginas.sort((a, b) => (ordem.get(a.arquivoId)! - ordem.get(b.arquivoId)!) || a.numero - b.numero);
}

// ---------- Itens ----------

export async function salvarItens(projetoId: string, itens: Esquadria[]): Promise<void> {
  await banco.itens.bulkPut(itens.map((e) => ({ ...e, projetoId })));
}

export function listarItens(projetoId: string): Promise<Esquadria[]> {
  return banco.itens.where("projetoId").equals(projetoId).toArray();
}

/** Atualiza um item e marca que a pessoa mexeu nele. */
export async function atualizarItem(id: string, parcial: Partial<Omit<Esquadria, "id">>): Promise<void> {
  await banco.itens.update(id, { ...parcial, editadoPorPessoa: true });
}

export async function removerItem(id: string): Promise<void> {
  await banco.itens.delete(id);
}

// ---------- Ajustes e progresso ----------

/** Lê um ajuste; devolve `padrao` se ainda não foi gravado. */
export async function lerAjuste<T>(chave: string, padrao: T): Promise<T> {
  const ajuste = await banco.ajustes.get(chave);
  return ajuste ? (ajuste.valor as T) : padrao;
}

export async function gravarAjuste(chave: string, valor: unknown): Promise<void> {
  await banco.ajustes.put({ chave, valor });
}

export function lerProgresso(projetoId: string): Promise<ProgressoSalvo | undefined> {
  return banco.progresso.get(projetoId);
}

export async function gravarProgresso(p: ProgressoSalvo): Promise<void> {
  await banco.progresso.put(p);
}
