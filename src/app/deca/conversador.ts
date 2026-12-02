/**
 * Quem responde pelo Deca:
 *  - Groq (grátis, opcional, chave própria em Ajustes): rápido e com limite separado do
 *    Gemini, então a análise dos projetos não come a cota do Deca. Se o Groq estiver
 *    sem limite ou fora do ar, o Gemini responde no lugar (chave errada não: precisa corrigir).
 *    O Groq às vezes recusa a própria resposta fora do formato (400 "json_validate_failed"):
 *    aproveita o texto que ele gerou ou tenta de novo uma vez no modo JSON simples.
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

/** Corpo de erro do Groq: { error: { message, code, failed_generation } }. */
interface CorpoErroGroq {
  message?: string;
  code?: string;
  /** O que o modelo gerou quando a resposta não passou no formato pedido. */
  failed_generation?: string;
}

/** Erro do Groq com frase para a pessoa. `codigo` 0 = nem chegou ao Groq. */
export class ErroGroq extends Error {
  constructor(
    readonly codigo: number,
    mensagem: string,
    readonly corpo: CorpoErroGroq = {},
  ) {
    super(mensagem);
    this.name = "ErroGroq";
  }
}

function erroGroq(codigo: number, corpo: CorpoErroGroq): ErroGroq {
  if (codigo === 401 || codigo === 403) return new ErroGroq(codigo, "O Groq recusou a chave. Copie a chave de novo em console.groq.com/keys e cole em Ajustes.", corpo);
  if (codigo === 429) return new ErroGroq(codigo, "Acabou o limite grátis do Groq por agora (por minuto ou do dia).", corpo);
  if (codigo >= 500) return new ErroGroq(codigo, "O Groq está fora do ar ou lotado agora.", corpo);
  const motivo = corpo.message ? ` (Groq: ${corpo.message.slice(0, 200)})` : "";
  return new ErroGroq(codigo, `O Groq respondeu com erro ${codigo}${motivo}. Tente de novo.`, corpo);
}

const lerJson = (texto: string | undefined): unknown => {
  try {
    return JSON.parse(texto ?? "");
  } catch {
    return null;
  }
};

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
  if (!r.ok) {
    const corpo = ((await r.json().catch(() => null)) as { error?: CorpoErroGroq } | null)?.error ?? {};
    throw erroGroq(r.status, corpo);
  }
  return r;
}

/** Formato da resposta escrito na instrução (o modo JSON simples não recebe o esquema). */
const FORMATO_ESCRITO = `

RESPONDA SÓ COM UM JSON neste formato (JSON Schema):
${JSON.stringify(paraJsonSchema(respostaDecaSchema))}
Exemplo: {"resposta":"...","acoes":[]}`;

export function criarConversadorGroq(chave: string, fetchFn: typeof fetch = (...a) => fetch(...a)): Conversador {
  return {
    async responder(historico, sistema, { sinal } = {}) {
      const mensagens = agrupar(historico).map((g) => ({ role: g.autor === "pessoa" ? "user" : "assistant", content: g.textos.join("\n\n") }));
      const pedir = async (simples: boolean) => {
        const r = await chamarGroq(
          fetchFn,
          "/chat/completions",
          chave,
          {
            method: "POST",
            body: JSON.stringify({
              model: MODELO_GROQ,
              messages: [{ role: "system", content: simples ? sistema + FORMATO_ESCRITO : sistema }, ...mensagens],
              // strict: false aceita os campos opcionais do formato do Deca.
              response_format: simples
                ? { type: "json_object" }
                : { type: "json_schema", json_schema: { name: "resposta_deca", schema: paraJsonSchema(respostaDecaSchema), strict: false } },
              reasoning_effort: "low",
            }),
          },
          sinal,
        );
        const corpo = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        return lerJson(corpo.choices?.[0]?.message?.content); // null = fora do formato: a conversa avisa
      };
      try {
        return await pedir(false);
      } catch (e) {
        if (!(e instanceof ErroGroq && e.corpo.code === "json_validate_failed")) throw e;
        // A validação do Groq é mais rígida que a nossa: o que ele gerou costuma servir.
        const gerado = lerJson(e.corpo.failed_generation);
        if (gerado && typeof gerado === "object") return gerado;
        return pedir(true);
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
        // Chave recusada não cai no Gemini (a pessoa precisa corrigir); o resto, sim.
        const passageiro = e instanceof ErroGroq && e.codigo !== 401 && e.codigo !== 403;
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
