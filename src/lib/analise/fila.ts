/**
 * Novas tentativas automáticas nas chamadas à IA.
 *
 * - Limite por minuto (HTTP 429): espera e tenta de novo, com espera dobrando a cada
 *   vez (ou o tempo que o próprio Gemini pedir).
 * - Servidor lotado (5xx) não é repetido aqui: o pedidor do Gemini já esperou e tentou
 *   os outros modelos; repetir de novo deixava a tela minutos parada antes do erro.
 * - Limite do DIA (cota "PerDay"): para na hora com `LimiteDiarioError`.
 *   O progresso fica salvo e a análise continua no dia seguinte.
 * - Cota zero ("limit: 0"): o modelo não está no plano grátis; sobe na hora
 *   (esperar não resolve; a tela pede para trocar de modelo).
 * - Consulta que passou do tempo limite (ErroDemorou): tenta de novo uma vez, na hora.
 * - Outros erros (chave inválida, pedido errado): sobem sem nova tentativa.
 */

import { semCotaNoGratis } from "./errosGemini";

export class LimiteDiarioError extends Error {
  constructor(mensagem = "Limite diário do Gemini atingido. Continue amanhã.") {
    super(mensagem);
    this.name = "LimiteDiarioError";
  }
}

const ESPERA_MAXIMA_MS = 60_000;

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Lê o "retryDelay": "37s" que o Gemini manda no erro 429, em ms. */
function esperaPedida(mensagem: string): number | null {
  const achado = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(mensagem);
  return achado ? Math.min(ESPERA_MAXIMA_MS, Number(achado[1]) * 1000) : null;
}

export async function comNovaTentativa<T>(
  fn: () => Promise<T>,
  opcoes: { tentativas?: number; esperaBaseMs?: number } = {},
): Promise<T> {
  const { tentativas = 4, esperaBaseMs = 2000 } = opcoes;
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await fn();
    } catch (erro) {
      if (erro instanceof LimiteDiarioError) throw erro;
      if ((erro as Error)?.name === "ErroDemorou") {
        if (tentativa >= 2) throw erro;
        continue;
      }
      const status = (erro as { status?: number }).status;
      const mensagem = String((erro as Error)?.message ?? "");
      if (status === 429 && semCotaNoGratis(mensagem)) throw erro;
      if (status === 429 && /PerDay/i.test(mensagem)) throw new LimiteDiarioError();
      if (status !== 429 || tentativa >= tentativas) throw erro;
      await dormir(esperaPedida(mensagem) ?? esperaBaseMs * 2 ** (tentativa - 1));
    }
  }
}
