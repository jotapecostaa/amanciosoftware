/**
 * Nova tentativa automática quando o Gemini responde "limite atingido" (HTTP 429).
 */
import { describe, expect, it } from "vitest";
import { LimiteDiarioError, comNovaTentativa } from "../../src/lib/analise/fila";

const erro429 = (cota: string) => Object.assign(new Error(`quotaId: GenerateRequests${cota}PerProjectPerModel-FreeTier`), { status: 429 });

describe("comNovaTentativa", () => {
  it("espera e tenta de novo no limite por minuto, até dar certo", async () => {
    let chamadas = 0;
    const r = await comNovaTentativa(
      async () => {
        chamadas++;
        if (chamadas < 3) throw erro429("PerMinute");
        return "ok";
      },
      { esperaBaseMs: 1 },
    );
    expect(r).toBe("ok");
    expect(chamadas).toBe(3);
  });

  it("no limite do dia para na hora com LimiteDiarioError", async () => {
    let chamadas = 0;
    await expect(
      comNovaTentativa(async () => {
        chamadas++;
        throw erro429("PerDay");
      }, { esperaBaseMs: 1 }),
    ).rejects.toBeInstanceOf(LimiteDiarioError);
    expect(chamadas).toBe(1);
  });

  it("cota zero (modelo fora do plano grátis) sobe o erro original, sem esperar nem virar limite do dia", async () => {
    let chamadas = 0;
    const original = Object.assign(new Error("quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier, limit: 0"), { status: 429 });
    await expect(
      comNovaTentativa(async () => {
        chamadas++;
        throw original;
      }, { esperaBaseMs: 1 }),
    ).rejects.toBe(original);
    expect(chamadas).toBe(1);
  });

  it("tenta de novo em servidor sobrecarregado (503)", async () => {
    let chamadas = 0;
    const r = await comNovaTentativa(async () => {
      chamadas++;
      if (chamadas === 1) throw Object.assign(new Error("overloaded"), { status: 503 });
      return 1;
    }, { esperaBaseMs: 1 });
    expect(r).toBe(1);
  });

  it("erro que não é de limite (ex.: chave inválida 400) sobe sem nova tentativa", async () => {
    let chamadas = 0;
    await expect(
      comNovaTentativa(async () => {
        chamadas++;
        throw Object.assign(new Error("API key not valid"), { status: 400 });
      }, { esperaBaseMs: 1 }),
    ).rejects.toThrow("API key not valid");
    expect(chamadas).toBe(1);
  });

  it("desiste depois do número máximo de tentativas", async () => {
    let chamadas = 0;
    await expect(
      comNovaTentativa(async () => {
        chamadas++;
        throw erro429("PerMinute");
      }, { tentativas: 3, esperaBaseMs: 1 }),
    ).rejects.toMatchObject({ status: 429 });
    expect(chamadas).toBe(3);
  });
});
