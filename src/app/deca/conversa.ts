/**
 * A conversa com o Deca, uma por projeto (Ajustes, "deca.conversa.<projeto>"; sem
 * projeto aberto, "deca.conversa"): guarda as mensagens, monta o
 * contexto do momento, pede a resposta, executa as ações e salva o resultado.
 * O "Desfazer" de cada ação vale enquanto a tela está aberta (não vai para o banco).
 */
import { acrescentarCorrecao, AJUSTE_CORRECOES, semCorrecao, type Correcao } from "../../lib/aprendizado";
import { banco } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import { ordenarItens } from "../../lib/dominio/ordem";
import { AJUSTE_MEMORIAS, chaveConversa, hojeLocal, memoriasQueValem, type Memoria } from "../../lib/memoria";
import { lerConfigSuprema } from "../../lib/regras/configSuprema";
import type { Esquadria } from "../../lib/dominio/tipos";
import type { ConfigSuprema } from "../../lib/regras/configSuprema";
import { aplicarAcoes, desfazerNoItem, transportar, type Aplicado, type Desfazer, type ResultadoAcao } from "./acoes";
import type { Conversador, MensagemIa } from "./conversador";
import { instrucaoDeca } from "./instrucao";
import { lerRespostaDeca } from "./resposta";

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

export const lerConversa = (projetoId: string | null) => repo.lerAjuste<MensagemDeca[]>(chaveConversa(projetoId), []);
const gravarConversa = (projetoId: string | null, lista: MensagemDeca[]) => repo.gravarAjuste(chaveConversa(projetoId), lista.slice(-LIMITE_GUARDADAS));
export const limparConversa = (projetoId: string | null) => repo.gravarAjuste(chaveConversa(projetoId), []);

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
export async function registrarPergunta(texto: string, projetoId: string | null): Promise<void> {
  await gravarConversa(projetoId, [...(await lerConversa(projetoId)), novaMensagem("pessoa", texto)]);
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
  /** Recado enquanto espera (Google lotado, Groq sem limite e Gemini no lugar). */
  aoAviso?: (texto: string) => void;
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
  const bruto = await opcoes.conversador.responder(historicoParaIa(await lerConversa(projetoId)), sistema, { sinal: opcoes.sinal, aoAviso: opcoes.aoAviso });
  opcoes.sinal?.throwIfAborted(); // parou: não aplica nada
  const resposta = lerRespostaDeca(bruto);
  if (!resposta) throw new Error("O Deca respondeu fora do formato. Tente de novo.");

  const aplicado = aplicarAcoes(resposta.acoes, { projetoId: projeto?.id ?? null, itens, memorias: todasMemorias, suprema });
  const resultados = projeto && aplicado.itens.length ? await gravarNoItemAtual(projeto.id, itens, aplicado, suprema) : aplicado.resultados;
  if (aplicado.memorias !== todasMemorias) await repo.gravarAjuste(AJUSTE_MEMORIAS, aplicado.memorias);
  if (aplicado.correcoes.length) {
    let correcoes = await repo.lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []);
    for (const c of aplicado.correcoes) correcoes = acrescentarCorrecao(correcoes, c);
    await repo.gravarAjuste(AJUSTE_CORRECOES, correcoes);
  }

  const mensagem = novaMensagem(
    "deca",
    resposta.resposta.trim(),
    resultados.map(({ ok, texto }) => ({ ok, texto })),
  );
  await gravarConversa(projetoId, [...(await lerConversa(projetoId)), mensagem]);
  return { id: mensagem.id, desfazer: resultados.map((r) => r.desfazer) };
}

/**
 * Grava as mudanças do Deca sobre os itens como estão AGORA no banco (a pessoa pode ter
 * editado durante a espera da resposta): só os campos que ele mudou. Item apagado
 * nesse meio-tempo não volta; a ação vira "não deu".
 */
async function gravarNoItemAtual(projetoId: string, lidos: Esquadria[], aplicado: Aplicado, suprema: ConfigSuprema): Promise<ResultadoAcao[]> {
  const comoLeu = new Map(lidos.map((e) => [e.id, e]));
  const agora = new Map((await banco.itens.bulkGet(aplicado.itens.map((e) => e.id))).flatMap((e) => (e ? [[e.id, e] as const] : [])));
  const levar = (e: Esquadria) => transportar(agora.get(e.id)!, comoLeu.get(e.id)!, e, suprema);
  await repo.salvarItens(projetoId, aplicado.itens.filter((e) => agora.has(e.id)).map(levar));
  return aplicado.resultados.map((r) => {
    if (r.desfazer?.tipo !== "item") return r;
    if (!agora.has(r.desfazer.antes.id)) return { ok: false, texto: `${r.texto} — não deu: o item foi apagado enquanto eu pensava.` };
    return { ...r, desfazer: { ...r.desfazer, antes: levar(r.desfazer.antes), depois: levar(r.desfazer.depois) } };
  });
}

/**
 * Volta uma ação do Deca: no item, só os campos que ele mudou (o que a pessoa editou
 * depois fica) e a correção que tinha ido para o aprendizado; memória nova apagada;
 * memória esquecida de volta. Devolve false se o item já foi apagado (nada a fazer).
 */
export async function desfazer(d: Desfazer): Promise<boolean> {
  if (d.tipo === "item") {
    const atual = await banco.itens.get(d.antes.id);
    if (!atual) return false;
    await repo.salvarItens(atual.projetoId, [desfazerNoItem(atual, d, await lerConfigSuprema())]);
    if (d.correcao) await repo.gravarAjuste(AJUSTE_CORRECOES, semCorrecao(await repo.lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []), d.correcao));
    return true;
  }
  const lista = await repo.lerAjuste<Memoria[]>(AJUSTE_MEMORIAS, []);
  await repo.gravarAjuste(AJUSTE_MEMORIAS, d.tipo === "lembrou" ? lista.filter((m) => m.id !== d.id) : [d.memoria, ...lista]);
  return true;
}
