// @vitest-environment node
/**
 * Deca pelo Groq (grátis, separado da cota do Gemini): como o pedido sai, como a
 * resposta volta, os erros explicados e a reserva no Gemini quando o Groq falha.
 */
import { describe, expect, it, vi } from "vitest";
import { comReserva, criarConversadorGroq, MODELO_GROQ, testarChaveGroq, type Conversador } from "../../src/app/deca/conversador";

const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
const respostaDeca = { resposta: "Oi", acoes: [] };

describe("Deca pelo Groq", () => {
  it("manda a instrução como 'system', a conversa como user/assistant, formato fixo e pouco raciocínio", async () => {
    const fetchFalso = vi.fn(async () => resposta({ choices: [{ message: { content: JSON.stringify(respostaDeca) } }] }));
    const deca = criarConversadorGroq("gsk_teste", fetchFalso);
    const r = await deca.responder(
      [
        { autor: "deca", texto: "fala de antes" },
        { autor: "pessoa", texto: "oi" },
        { autor: "deca", texto: "olá" },
        { autor: "pessoa", texto: "J01 com 3" },
      ],
      "Você é o Deca",
    );
    expect(r).toEqual(respostaDeca);
    const [url, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer gsk_teste");
    const corpo = JSON.parse(String(init.body));
    expect(corpo.model).toBe(MODELO_GROQ);
    expect(corpo.messages).toEqual([
      { role: "system", content: "Você é o Deca" },
      { role: "user", content: "oi" },
      { role: "assistant", content: "olá" },
      { role: "user", content: "J01 com 3" },
    ]);
    expect(corpo.response_format.type).toBe("json_schema");
    expect(corpo.response_format.json_schema.strict).toBe(false);
    expect(corpo.response_format.json_schema.schema.properties.resposta).toBeDefined();
    expect(corpo.reasoning_effort).toBe("low");
  });

  it("chave recusada e limite grátis acabado: frases claras, citando o Groq", async () => {
    const recusada = criarConversadorGroq("x", async () => resposta({ error: { message: "Invalid API Key" } }, 401));
    await expect(recusada.responder([{ autor: "pessoa", texto: "oi" }], "s")).rejects.toThrow(/Groq recusou a chave/);
    const limite = criarConversadorGroq("x", async () => resposta({ error: { message: "Rate limit reached" } }, 429));
    await expect(limite.responder([{ autor: "pessoa", texto: "oi" }], "s")).rejects.toThrow(/limite grátis do Groq/);
    const semInternet = criarConversadorGroq("x", async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(semInternet.responder([{ autor: "pessoa", texto: "oi" }], "s")).rejects.toThrow(/falar com o Groq/);
  });

  it("Groq com limite acabado ou fora do ar: o Gemini responde no lugar e a tela é avisada", async () => {
    const groq = criarConversadorGroq("x", async () => resposta({}, 429));
    const gemini: Conversador = { responder: vi.fn(async () => respostaDeca) };
    const aoAviso = vi.fn();
    expect(await comReserva(groq, gemini).responder([{ autor: "pessoa", texto: "oi" }], "s", { aoAviso })).toEqual(respostaDeca);
    expect(aoAviso).toHaveBeenCalledWith(expect.stringMatching(/Gemini/));
  });

  it("chave do Groq errada não cai no Gemini: a pessoa precisa saber para corrigir", async () => {
    const groq = criarConversadorGroq("x", async () => resposta({}, 401));
    const gemini: Conversador = { responder: vi.fn(async () => respostaDeca) };
    await expect(comReserva(groq, gemini).responder([{ autor: "pessoa", texto: "oi" }], "s")).rejects.toThrow(/recusou a chave/);
    expect(gemini.responder).not.toHaveBeenCalled();
  });

  it("testar a chave usa a lista de modelos (não gasta o limite de mensagens)", async () => {
    const fetchFalso = vi.fn(async () => resposta({ data: [{ id: MODELO_GROQ }] }));
    expect(await testarChaveGroq("gsk_ok", fetchFalso)).toEqual({ ok: true });
    expect((fetchFalso.mock.calls[0] as unknown as [string])[0]).toBe("https://api.groq.com/openai/v1/models");
    expect(await testarChaveGroq("ruim", async () => resposta({}, 401))).toMatchObject({ ok: false, texto: expect.stringMatching(/recusou/) });
  });
});
