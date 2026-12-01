/**
 * Quem responde pelo Deca: o Gemini (mesma chave e modelo grátis de Ajustes, com
 * as reservas de quando lota) ou, no modo demonstração (`?simulado=1`), regras
 * simples que imitam o formato da resposta (para testar sem chave e sem rede).
 */
import type { Content } from "@google/genai";
import type { PedidoGemini } from "../../lib/analise/gemini";
import { registroUsoGemini } from "../../lib/analise/usoGemini";
import { lerAjuste } from "../../lib/db/repositorio";
import { AJUSTE_CHAVE, lerModelo, modoDemonstracao } from "../analise/obterAnalisador";
import { respostaDecaSchema, type RespostaDeca } from "./resposta";

export interface MensagemIa {
  autor: "pessoa" | "deca";
  texto: string;
}

export interface Conversador {
  /** Resposta crua (validada depois por `lerRespostaDeca`). */
  responder(historico: MensagemIa[], sistema: string, sinal?: AbortSignal): Promise<unknown>;
}

/**
 * Histórico no formato do Gemini: começa pela pessoa e junta mensagens seguidas do
 * mesmo autor (ex.: duas tentativas depois de um erro).
 */
export function paraConteudos(historico: MensagemIa[]): Content[] {
  const inicio = historico.findIndex((m) => m.autor === "pessoa");
  const conteudos: Content[] = [];
  for (const m of inicio < 0 ? [] : historico.slice(inicio)) {
    const role = m.autor === "pessoa" ? "user" : "model";
    const ultimo = conteudos.at(-1);
    if (ultimo?.role === role) ultimo.parts!.push({ text: m.texto });
    else conteudos.push({ role, parts: [{ text: m.texto }] });
  }
  return conteudos;
}

/** O SDK do Google só é baixado na primeira mensagem (não pesa a abertura do site). */
export function criarConversadorGemini(config: { chave: string; modelo: string }): Conversador {
  let pedidor: Promise<(pedido: PedidoGemini) => Promise<unknown>> | undefined;
  return {
    async responder(historico, sistema, sinal) {
      pedidor ??= import("../../lib/analise/gemini").then((m) => m.criarPedidorGemini({ ...config, uso: registroUsoGemini }));
      return (await pedidor)({ contents: paraConteudos(historico), schema: respostaDecaSchema, sistema, sinal });
    },
  };
}

/** Modo demonstração: "lembra que…" guarda; "J01 com 4 folhas" muda o modelo; o resto ganha resposta fixa. */
export function criarConversadorDemonstracao(): Conversador {
  return {
    async responder(historico) {
      const texto = historico.filter((m) => m.autor === "pessoa").at(-1)?.texto.trim() ?? "";
      const lembrar = /^(?:deca,?\s*)?(?:lembr[ae]|guard[ae]|anot[ae])\s+(?:que\s+)?(.+)$/i.exec(texto);
      if (lembrar) {
        const projeto = /\b(n?esse|n?este|deste|desse) projeto\b/i.test(texto);
        return { resposta: "Anotado.", acoes: [{ tipo: "lembrar", texto: lembrar[1]!, escopo: projeto ? "projeto" : "geral" }] } satisfies RespostaDeca;
      }
      const folhas = /\b([A-Z]{1,2}\d{1,3})\b.*?\b(\d{1,2})\s*folhas\b/i.exec(texto);
      if (folhas) {
        const n = folhas[2]!.padStart(2, "0");
        return {
          resposta: `Mudei a ${folhas[1]!.toUpperCase()} para ${n} folhas.`,
          acoes: [{ tipo: "alterar_item", item: folhas[1]!.toUpperCase(), campos: { modelo: `JANELA DE CORRER ${n} FOLHAS` } }],
        } satisfies RespostaDeca;
      }
      return { resposta: "Modo demonstração: com a chave do Gemini em Ajustes eu respondo de verdade.", acoes: [] } satisfies RespostaDeca;
    },
  };
}

/** Demonstração, Gemini com a chave salva, ou null (sem chave). */
export async function obterConversador(busca: string): Promise<Conversador | null> {
  if (modoDemonstracao(busca)) return criarConversadorDemonstracao();
  const chave = (await lerAjuste<string>(AJUSTE_CHAVE, "")).trim();
  return chave ? criarConversadorGemini({ chave, modelo: await lerModelo() }) : null;
}
