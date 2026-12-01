/**
 * Escolhe a IA da análise: modo demonstração (`?simulado=1`) ou Gemini com a
 * chave salva em Ajustes. Sem chave, devolve null (a tela explica o que fazer).
 */
import type { Analisador } from "../../lib/analise/analisador";
import { criarAnalisadorDemonstracao } from "../../lib/analise/demonstracao";
import { MODELO_PADRAO, criarAnalisadorGemini } from "../../lib/analise/gemini";
import { lerAjuste } from "../../lib/db/repositorio";

export const AJUSTE_CHAVE = "gemini.chave";
export const AJUSTE_MODELO = "gemini.modelo";

export const modoDemonstracao = (busca: string) => new URLSearchParams(busca).get("simulado") === "1";

export async function obterAnalisador(busca: string): Promise<Analisador | null> {
  if (modoDemonstracao(busca)) return criarAnalisadorDemonstracao();
  const chave = (await lerAjuste<string>(AJUSTE_CHAVE, "")).trim();
  if (!chave) return null;
  const modelo = (await lerAjuste<string>(AJUSTE_MODELO, MODELO_PADRAO)).trim() || MODELO_PADRAO;
  return criarAnalisadorGemini({ chave, modelo });
}
