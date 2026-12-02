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

  it("Groq recusa a própria resposta fora do formato (400 json_validate_failed): aproveita o texto que ele gerou", async () => {
    const falhou = { error: { message: "Failed to validate JSON", code: "json_validate_failed", failed_generation: JSON.stringify(respostaDeca) } };
    const fetchFalso = vi.fn(async () => resposta(falhou, 400));
    expect(await criarConversadorGroq("x", fetchFalso).responder([{ autor: "pessoa", texto: "oi" }], "s")).toEqual(respostaDeca);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("json_validate_failed sem texto aproveitável: tenta de novo uma vez no modo JSON simples", async () => {
    const fetchFalso = vi
      .fn()
      .mockResolvedValueOnce(resposta({ error: { code: "json_validate_failed", message: "x", failed_generation: "texto solto" } }, 400))
      .mockResolvedValueOnce(resposta({ choices: [{ message: { content: JSON.stringify(respostaDeca) } }] }));
    expect(await criarConversadorGroq("x", fetchFalso).responder([{ autor: "pessoa", texto: "oi" }], "s")).toEqual(respostaDeca);
    const segundo = JSON.parse(String((fetchFalso.mock.calls[1] as [string, RequestInit])[1].body));
    expect(segundo.response_format).toEqual({ type: "json_object" });
    expect(segundo.messages[0].content).toMatch(/"resposta"/); // o formato vai escrito na instrução
  });

  it("outro erro 400: mostra o motivo do Groq e o Gemini responde no lugar", async () => {
    const groq = criarConversadorGroq("x", async () => resposta({ error: { message: "context too long" } }, 400));
    await expect(groq.responder([{ autor: "pessoa", texto: "oi" }], "s")).rejects.toThrow(/context too long/);
    const gemini: Conversador = { responder: vi.fn(async () => respostaDeca) };
    expect(await comReserva(groq, gemini).responder([{ autor: "pessoa", texto: "oi" }], "s")).toEqual(respostaDeca);
  });

  it("testar a chave usa a lista de modelos (não gasta o limite de mensagens)", async () => {
    const fetchFalso = vi.fn(async () => resposta({ data: [{ id: MODELO_GROQ }] }));
    expect(await testarChaveGroq("gsk_ok", fetchFalso)).toEqual({ ok: true });
    expect((fetchFalso.mock.calls[0] as unknown as [string])[0]).toBe("https://api.groq.com/openai/v1/models");
    expect(await testarChaveGroq("ruim", async () => resposta({}, 401))).toMatchObject({ ok: false, texto: expect.stringMatching(/recusou/) });
  });
});
