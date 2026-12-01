/**
 * Uso da cota grátis do Gemini: conta as consultas por modelo no "dia do Google"
 * (zera à meia-noite do Pacífico) e guarda o limite que o próprio Google informa.
 */
import { describe, expect, it } from "vitest";
import {
  USO_VAZIO,
  anotarErroDeCota,
  cotaDoErro,
  definirLimite,
  diaDoGoogle,
  proximaVirada,
  somarConsulta,
  usoDeHoje,
} from "../../src/lib/analise/usoGemini";

/** Erro 429 de cota diária como o Google manda (resumido). */
const erroDia = (valor: string) =>
  `{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","details":[{"@type":"type.googleapis.com/google.rpc.QuotaFailure","violations":[{"quotaMetric":"generativelanguage.googleapis.com/generate_content_free_tier_requests","quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier","quotaDimensions":{"model":"gemini-3.8-flash"},"quotaValue":"${valor}"}]}]}}`;
const erroMinuto =
  '{"error":{"code":429,"details":[{"violations":[{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier","quotaValue":"10"}]},{"retryDelay":"37s"}]}}';

describe("dia do Google", () => {
  it("é o dia no fuso do Pacífico (cota zera à meia-noite de lá)", () => {
    expect(diaDoGoogle(new Date("2026-12-02T06:30:00Z"))).toBe("2026-12-01"); // 22:30 em Los Angeles
    expect(diaDoGoogle(new Date("2026-12-02T08:30:00Z"))).toBe("2026-12-02");
  });

  it("a próxima virada é a meia-noite do Pacífico (inverno e horário de verão)", () => {
    expect(proximaVirada(new Date("2026-12-01T15:00:00Z")).toISOString()).toBe("2026-12-02T08:00:00.000Z");
    expect(proximaVirada(new Date("2026-07-01T15:00:00Z")).toISOString()).toBe("2026-07-02T07:00:00.000Z");
  });
});

describe("cotaDoErro", () => {
  it("lê o limite do dia que o Google informa no erro 429; por minuto ou zero não contam", () => {
    expect(cotaDoErro(erroDia("250"))).toEqual({ porDia: 250 });
    expect(cotaDoErro(erroMinuto)).toEqual({});
    expect(cotaDoErro(erroDia("0"))).toEqual({});
    expect(cotaDoErro("qualquer coisa")).toEqual({});
  });
});

describe("contagem", () => {
  const hoje = new Date("2026-12-01T15:00:00Z");
  const amanha = new Date("2026-12-02T15:00:00Z");

  it("soma por modelo e zera no dia seguinte, guardando o limite conhecido", () => {
    let uso = somarConsulta(USO_VAZIO, "gemini-3.8-flash", hoje);
    uso = somarConsulta(uso, "gemini-3.8-flash", hoje);
    uso = somarConsulta(uso, "gemini-3.6-flash", hoje);
    uso = definirLimite(uso, "gemini-3.8-flash", 250);
    expect(uso.consultas).toEqual({ "gemini-3.8-flash": 2, "gemini-3.6-flash": 1 });

    const depois = somarConsulta(uso, "gemini-3.8-flash", amanha);
    expect(depois.consultas).toEqual({ "gemini-3.8-flash": 1 });
    expect(depois.limitePorDia).toEqual({ "gemini-3.8-flash": 250 });
  });

  it("erro de cota do dia: marca o modelo como esgotado hoje e guarda o limite do Google", () => {
    const uso = anotarErroDeCota(somarConsulta(USO_VAZIO, "gemini-3.8-flash", hoje), "gemini-3.8-flash", erroDia("250"), hoje);
    expect(uso.esgotados).toEqual(["gemini-3.8-flash"]);
    expect(uso.limitePorDia["gemini-3.8-flash"]).toBe(250);
    expect(anotarErroDeCota(USO_VAZIO, "gemini-3.8-flash", erroMinuto, hoje).esgotados).toEqual([]);
  });

  it("limite apagado (vazio ou zero) volta a desconhecido", () => {
    expect(definirLimite(definirLimite(USO_VAZIO, "m", 250), "m", null).limitePorDia).toEqual({});
    expect(definirLimite(USO_VAZIO, "m", 0).limitePorDia).toEqual({});
  });

  it("resumo de hoje: o modelo escolhido primeiro (mesmo sem uso), depois os outros usados; dia velho vale zero", () => {
    let uso = somarConsulta(USO_VAZIO, "gemini-3.6-flash", hoje);
    uso = definirLimite(uso, "gemini-3.8-flash", 250);
    expect(usoDeHoje(uso, "gemini-3.8-flash", hoje)).toEqual([
      { modelo: "gemini-3.8-flash", consultas: 0, limite: 250, esgotado: false },
      { modelo: "gemini-3.6-flash", consultas: 1, limite: undefined, esgotado: false },
    ]);
    expect(usoDeHoje(uso, "gemini-3.8-flash", amanha)).toEqual([{ modelo: "gemini-3.8-flash", consultas: 0, limite: 250, esgotado: false }]);
  });
});
