/**
 * Escolhe a IA da análise: modo demonstração (`?simulado=1`) ou Gemini com a
 * chave salva em Ajustes. Sem chave, devolve null (a tela explica o que fazer).
 */
import type { Analisador } from "../../lib/analise/analisador";
import { criarAnalisadorDemonstracao } from "../../lib/analise/demonstracao";
import { guardaEnviosGemini } from "../../lib/analise/enviosGemini";
import { MODELO_PADRAO } from "../../lib/analise/modelos";
import { registroUsoGemini } from "../../lib/analise/usoGemini";
import { lerAjuste } from "../../lib/db/repositorio";

export const AJUSTE_CHAVE = "gemini.chave";
export const AJUSTE_MODELO = "gemini.modelo";

/** Modelos que saíram do plano grátis (12/2026): quem tinha salvo passa para o padrão atual. */
const MODELOS_ANTIGOS = new Set(["gemini-flash-latest", "gemini-2.5-flash"]);

/** Modelo salvo em Ajustes; o padrão antigo vira o padrão atual. */
export async function lerModelo(): Promise<string> {
  const salvo = (await lerAjuste<string>(AJUSTE_MODELO, MODELO_PADRAO)).trim();
  return !salvo || MODELOS_ANTIGOS.has(salvo) ? MODELO_PADRAO : salvo;
}

export const modoDemonstracao = (busca: string) => new URLSearchParams(busca).get("simulado") === "1";

/** `aoTrocarModelo`: avisado quando um modelo reserva lê parte do projeto (o escolhido estava lotado). */
export async function obterAnalisador(busca: string, aoTrocarModelo?: (modelo: string) => void): Promise<Analisador | null> {
  if (modoDemonstracao(busca)) return criarAnalisadorDemonstracao();
  const chave = (await lerAjuste<string>(AJUSTE_CHAVE, "")).trim();
  if (!chave) return null;
  const { criarAnalisadorGemini } = await import("../../lib/analise/gemini"); // SDK do Google só aqui
  return criarAnalisadorGemini({ chave, modelo: await lerModelo(), aoTrocarModelo, uso: registroUsoGemini, envios: guardaEnviosGemini });
}
