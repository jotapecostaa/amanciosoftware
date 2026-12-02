/**
 * Quem responde pelo Deca:
 *  - Groq (grátis, opcional, chave própria em Ajustes): rápido e com limite separado do
 *    Gemini, então a análise dos projetos não come a cota do Deca. Se o Groq estiver
 *    sem limite ou fora do ar, o Gemini responde no lugar (chave errada não: precisa corrigir).
 *  - Gemini (mesma chave e modelo da análise), em modo rápido: pouco raciocínio antes de
 *    responder e limite de tempo por tentativa.
 *  - Modo demonstração (`?simulado=1`): regras simples que imitam a resposta (sem rede).
 * O conversador é reaproveitado entre mensagens (não monta tudo de novo a cada uma).
 */
import type { Content } from "@google/genai";
import type { PedidoGemini } from "../../lib/analise/gemini";
import { paraJsonSchema } from "../../lib/analise/respostas";
import { registroUsoGemini } from "../../lib/analise/usoGemini";
import { lerAjuste } from "../../lib/db/repositorio";
import { AJUSTE_CHAVE, lerModelo, modoDemonstracao } from "../analise/obterAnalisador";
import { respostaDecaSchema, type RespostaDeca } from "./resposta";

export const AJUSTE_CHAVE_GROQ = "groq.chave";
/** Modelo do Groq no plano grátis com resposta em formato fixo (conferido em console.groq.com/docs). */
export const MODELO_GROQ = "openai/gpt-oss-120b";
const URL_GROQ = "https://api.groq.com/openai/v1";
/** Tempo máximo de cada tentativa de resposta do Deca. */
const LIMITE_DECA_MS = 45_000;

export interface MensagemIa {
  autor: "pessoa" | "deca";
  texto: string;
}

export interface OpcoesResposta {
  sinal?: AbortSignal;
  /** Recado para a tela enquanto espera (ex.: "Google lotado, tento de novo em 5 s"). */
  aoAviso?: (texto: string) => void;
}

export interface Conversador {
  /** Resposta crua (validada depois por `lerRespostaDeca`). */
  responder(historico: MensagemIa[], sistema: string, opcoes?: OpcoesResposta): Promise<unknown>;
}

/** Conversa a partir da primeira fala da pessoa, juntando falas seguidas do mesmo autor. */
function agrupar(historico: MensagemIa[]): { autor: MensagemIa["autor"]; textos: string[] }[] {
  const inicio = historico.findIndex((m) => m.autor === "pessoa");
  const grupos: { autor: MensagemIa["autor"]; textos: string[] }[] = [];
  for (const m of inicio < 0 ? [] : historico.slice(inicio)) {
    const ultimo = grupos.at(-1);
    if (ultimo?.autor === m.autor) ultimo.textos.push(m.texto);
    else grupos.push({ autor: m.autor, textos: [m.texto] });
  }
  return grupos;
}

/** Histórico no formato do Gemini (começa pela pessoa; falas seguidas viram partes). */
export function paraConteudos(historico: MensagemIa[]): Content[] {
  return agrupar(historico).map((g) => ({ role: g.autor === "pessoa" ? "user" : "model", parts: g.textos.map((text) => ({ text })) }));
}

// ---------- Gemini ----------

export function criarConversadorGemini(config: { chave: string; modelo: string }): Conversador {
  let pedidor: Promise<(pedido: PedidoGemini) => Promise<unknown>> | undefined;
  return {
    async responder(historico, sistema, { sinal, aoAviso } = {}) {
      // O SDK do Google só é baixado na primeira mensagem (não pesa a abertura do site).
      pedidor ??= import("../../lib/analise/gemini").then((m) => m.criarPedidorGemini({ ...config, uso: registroUsoGemini }));
      return (await pedidor)({
        contents: paraConteudos(historico),
        schema: respostaDecaSchema,
        sistema,
        sinal,
        rapido: true,
        limiteMs: LIMITE_DECA_MS,
        aoEsperar: (_modelo, ms) => aoAviso?.(`O Google está lotado; tento de novo em ${Math.ceil(ms / 1000)} s…`),
      });
    },
  };
}

// ---------- Groq ----------

/** Erro do Groq com frase para a pessoa. `codigo` 0 = nem chegou ao Groq. */
export class ErroGroq extends Error {
  constructor(
    readonly codigo: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroGroq";
  }
}

function erroGroq(codigo: number): ErroGroq {
  if (codigo === 401 || codigo === 403) return new ErroGroq(codigo, "O Groq recusou a chave. Copie a chave de novo em console.groq.com/keys e cole em Ajustes.");
  if (codigo === 429) return new ErroGroq(codigo, "Acabou o limite grátis do Groq por agora (por minuto ou do dia).");
  if (codigo >= 500) return new ErroGroq(codigo, "O Groq está fora do ar ou lotado agora.");
  return new ErroGroq(codigo, `O Groq respondeu com erro ${codigo}. Tente de novo.`);
}

/** Chama o Groq; falha de rede ou tempo esgotado vira ErroGroq 0. */
async function chamarGroq(fetchFn: typeof fetch, caminho: string, chave: string, init: RequestInit, sinal?: AbortSignal): Promise<Response> {
  const relogio = AbortSignal.timeout(LIMITE_DECA_MS);
  let r: Response;
  try {
    r = await fetchFn(`${URL_GROQ}${caminho}`, {
      ...init,
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      signal: sinal ? AbortSignal.any([sinal, relogio]) : relogio,
    });
  } catch (e) {
    if (sinal?.aborted) throw e;
    throw new ErroGroq(0, relogio.aborted ? "O Groq não respondeu a tempo. Tente de novo." : "Não deu para falar com o Groq. Verifique a internet.");
  }
  if (!r.ok) throw erroGroq(r.status);
  return r;
}

export function criarConversadorGroq(chave: string, fetchFn: typeof fetch = (...a) => fetch(...a)): Conversador {
  return {
    async responder(historico, sistema, { sinal } = {}) {
      const mensagens = agrupar(historico).map((g) => ({ role: g.autor === "pessoa" ? "user" : "assistant", content: g.textos.join("\n\n") }));
      const r = await chamarGroq(
        fetchFn,
        "/chat/completions",
        chave,
        {
          method: "POST",
          body: JSON.stringify({
            model: MODELO_GROQ,
            messages: [{ role: "system", content: sistema }, ...mensagens],
            // strict: false aceita os campos opcionais do formato do Deca.
            response_format: { type: "json_schema", json_schema: { name: "resposta_deca", schema: paraJsonSchema(respostaDecaSchema), strict: false } },
            reasoning_effort: "low",
          }),
        },
        sinal,
      );
      const corpo = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      try {
        return JSON.parse(corpo.choices?.[0]?.message?.content ?? "");
      } catch {
        return null; // fora do formato: a conversa diz isso à pessoa
      }
    },
  };
}

/** Confere a chave pela lista de modelos (não gasta o limite de mensagens). */
export async function testarChaveGroq(chave: string, fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<{ ok: true } | { ok: false; texto: string }> {
  try {
    await chamarGroq(fetchFn, "/models", chave, { method: "GET" });
    return { ok: true };
  } catch (e) {
    return { ok: false, texto: e instanceof Error ? e.message : "Não deu para testar a chave do Groq." };
  }
}

/** Groq primeiro; sem limite, fora do ar ou sem resposta, o Gemini responde no lugar. */
export function comReserva(principal: Conversador, reserva: Conversador | null): Conversador {
  if (!reserva) return principal;
  return {
    async responder(historico, sistema, opcoes = {}) {
      try {
        return await principal.responder(historico, sistema, opcoes);
      } catch (e) {
        const passageiro = e instanceof ErroGroq && (e.codigo === 0 || e.codigo === 429 || e.codigo >= 500);
        if (!passageiro || opcoes.sinal?.aborted) throw e;
        opcoes.aoAviso?.(`${e.message} Respondendo pelo Gemini.`);
        return reserva.responder(historico, sistema, opcoes);
      }
    },
  };
}

// ---------- Demonstração ----------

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
      return { resposta: "Modo demonstração: com a chave do Gemini (ou do Groq) em Ajustes eu respondo de verdade.", acoes: [] } satisfies RespostaDeca;
    },
  };
}

// ---------- Escolha ----------

/** O último conversador montado: a próxima mensagem com as mesmas chaves reaproveita. */
let ultimo: { assinatura: string; conversador: Conversador } | undefined;

/** Demonstração, Groq (com o Gemini de reserva), Gemini, ou null (sem nenhuma chave). */
export async function obterConversador(busca: string): Promise<Conversador | null> {
  if (modoDemonstracao(busca)) return criarConversadorDemonstracao();
  const groq = (await lerAjuste<string>(AJUSTE_CHAVE_GROQ, "")).trim();
  const gemini = (await lerAjuste<string>(AJUSTE_CHAVE, "")).trim();
  if (!groq && !gemini) return null;
  const modelo = await lerModelo();
  const assinatura = JSON.stringify([groq, gemini, modelo]);
  if (ultimo?.assinatura !== assinatura) {
    const doGemini = gemini ? criarConversadorGemini({ chave: gemini, modelo }) : null;
    ultimo = { assinatura, conversador: groq ? comReserva(criarConversadorGroq(groq), doGemini) : doGemini! };
  }
  return ultimo.conversador;
}
