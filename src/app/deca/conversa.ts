/**
 * A conversa com o Deca: guarda as mensagens (Ajustes, "deca.conversa"), monta o
 * contexto do momento, pede a resposta, executa as ações e salva o resultado.
 * O "Desfazer" de cada ação vale enquanto a tela está aberta (não vai para o banco).
 */
import { acrescentarCorrecao, AJUSTE_CORRECOES, type Correcao } from "../../lib/aprendizado";
import * as repo from "../../lib/db/repositorio";
import { ordenarItens } from "../../lib/dominio/ordem";
import { AJUSTE_MEMORIAS, hojeLocal, memoriasQueValem, type Memoria } from "../../lib/memoria";
import { lerConfigSuprema } from "../../lib/regras/configSuprema";
import { aplicarAcoes, type Desfazer } from "./acoes";
import type { Conversador, MensagemIa } from "./conversador";
import { instrucaoDeca } from "./instrucao";
import { lerRespostaDeca } from "./resposta";

export const AJUSTE_CONVERSA = "deca.conversa";
/** Mensagens guardadas; só as últimas vão para a IA. */
const LIMITE_GUARDADAS = 60;
const LIMITE_PARA_IA = 12;

export interface MensagemDeca {
  id: string;
  autor: "pessoa" | "deca";
  texto: string;
  /** O que o Deca fez (ou não conseguiu) nesta resposta. */
  resultados?: { ok: boolean; texto: string }[];
}

export const lerConversa = () => repo.lerAjuste<MensagemDeca[]>(AJUSTE_CONVERSA, []);
const gravarConversa = (lista: MensagemDeca[]) => repo.gravarAjuste(AJUSTE_CONVERSA, lista.slice(-LIMITE_GUARDADAS));
export const limparConversa = () => repo.gravarAjuste(AJUSTE_CONVERSA, []);

const novaMensagem = (autor: MensagemDeca["autor"], texto: string, resultados?: MensagemDeca["resultados"]): MensagemDeca => ({
  id: crypto.randomUUID(),
  autor,
  texto,
  ...(resultados?.length && { resultados }),
});

/** As últimas mensagens para a IA; na fala do Deca vai junto o que ele fez (para não repetir). */
export function historicoParaIa(lista: MensagemDeca[]): MensagemIa[] {
  return lista.slice(-LIMITE_PARA_IA).map((m) => {
    const feito = m.resultados?.map((r) => `${r.ok ? "feito" : "não deu"}: ${r.texto}`).join("; ");
    return { autor: m.autor, texto: feito ? `${m.texto}\n[${feito}]` : m.texto };
  });
}

/** Põe a fala da pessoa na conversa (aparece na hora, antes da resposta). */
export async function registrarPergunta(texto: string): Promise<void> {
  await gravarConversa([...(await lerConversa()), novaMensagem("pessoa", texto)]);
}

/**
 * Pede a resposta para a conversa como está (a última fala é da pessoa), executa as
 * ações e salva tudo. Devolve o id da resposta e como desfazer cada ação.
 * Erro do Gemini sobe para a tela explicar (a fala da pessoa fica, para tentar de novo).
 */
export async function responder(opcoes: {
  conversador: Conversador;
  projetoId: string | null;
  tela: string;
  sinal?: AbortSignal;
}): Promise<{ id: string; desfazer: (Desfazer | undefined)[] }> {
  const { projetoId } = opcoes;
  const projeto = projetoId ? ((await repo.lerProjeto(projetoId)) ?? null) : null;
  const itens = projeto ? ordenarItens(await repo.listarItens(projeto.id)) : [];
  const todasMemorias = await repo.lerAjuste<Memoria[]>(AJUSTE_MEMORIAS, []);
  const suprema = await lerConfigSuprema();

  const sistema = instrucaoDeca({
    tela: opcoes.tela,
    projeto,
    itens,
    memorias: memoriasQueValem(todasMemorias, projeto?.id ?? null),
    hoje: hojeLocal(),
  });
  const bruto = await opcoes.conversador.responder(historicoParaIa(await lerConversa()), sistema, opcoes.sinal);
  const resposta = lerRespostaDeca(bruto);
  if (!resposta) throw new Error("O Deca respondeu fora do formato. Tente de novo.");

  const aplicado = aplicarAcoes(resposta.acoes, { projetoId: projeto?.id ?? null, itens, memorias: todasMemorias, suprema });
  if (projeto && aplicado.itens.length) await repo.salvarItens(projeto.id, aplicado.itens);
  if (aplicado.memorias !== todasMemorias) await repo.gravarAjuste(AJUSTE_MEMORIAS, aplicado.memorias);
  if (aplicado.correcoes.length) {
    let correcoes = await repo.lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []);
    for (const c of aplicado.correcoes) correcoes = acrescentarCorrecao(correcoes, c);
    await repo.gravarAjuste(AJUSTE_CORRECOES, correcoes);
  }

  const mensagem = novaMensagem(
    "deca",
    resposta.resposta.trim(),
    aplicado.resultados.map(({ ok, texto }) => ({ ok, texto })),
  );
  await gravarConversa([...(await lerConversa()), mensagem]);
  return { id: mensagem.id, desfazer: aplicado.resultados.map((r) => r.desfazer) };
}

/** Volta uma ação do Deca (item como estava; memória nova apagada; memória esquecida de volta). */
export async function desfazer(d: Desfazer): Promise<void> {
  if (d.tipo === "item") {
    await repo.salvarItens(d.antes.projetoId, [d.antes]);
    return;
  }
  const lista = await repo.lerAjuste<Memoria[]>(AJUSTE_MEMORIAS, []);
  await repo.gravarAjuste(AJUSTE_MEMORIAS, d.tipo === "lembrou" ? lista.filter((m) => m.id !== d.id) : [d.memoria, ...lista]);
}
