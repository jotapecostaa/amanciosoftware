/**
 * Avaliação da linha Suprema: decidida por regra com fonte, nunca por chute.
 */
import { describe, expect, it } from "vitest";
import { avaliarSuprema, type RegraSuprema } from "../../src/lib/regras/suprema";
import { campoOk, comMedida, esquadria } from "./fabrica";

const regraConfiavel: RegraSuprema = {
  id: "jcr-altura",
  tipo: "janela",
  descricao: "Janela de correr",
  alturaMax: 1750,
  fonte: "Catálogo do fornecedor 2026",
  data: "2026-12-01",
  confiavel: true,
};
const regraNaoOficial: RegraSuprema = { ...regraConfiavel, id: "blog", fonte: "Blog FG Esquadrias", confiavel: false };

describe("avaliarSuprema", () => {
  it("sem medida: avaliar", () => {
    const e = esquadria({ medida: { valor: null, status: "conferir", base: "não informado" } });
    expect(avaliarSuprema(e, [regraConfiavel]).resultado).toBe("avaliar");
  });

  it("sem regra para o tipo: avaliar, dizendo que não há regra", () => {
    const r = avaliarSuprema(esquadria({ tipo: campoOk("fachada") }), [regraConfiavel]);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toMatch(/sem regra cadastrada/i);
  });

  it("regra de fonte não confiável: só avaliar, citando a fonte e o limite", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700) }), [regraNaoOficial]);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toContain("Blog FG Esquadrias");
    expect(r.nota).toContain("1750");
  });

  it("dentro do limite de fonte confiável: atende, com a regra usada", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700) }), [regraConfiavel]);
    expect(r.resultado).toBe("atende");
    expect(r.regraId).toBe("jcr-altura");
  });

  it("acima do limite: não atende, dizendo o excesso em mm", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1800) }), [regraConfiavel]);
    expect(r.resultado).toBe("nao_atende");
    expect(r.nota).toContain("50 mm");
  });

  it("medida estimada dentro do limite: atende, mas pede conferência", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700, "estimado") }), [regraConfiavel]);
    expect(r.resultado).toBe("atende");
    expect(r.nota).toContain("medida estimada, conferir");
  });

  it("medida marcada para conferir: avaliar", () => {
    const e = esquadria({ medida: { ...comMedida(1200, 1700), status: "conferir", base: "divergência" } });
    expect(avaliarSuprema(e, [regraConfiavel]).resultado).toBe("avaliar");
  });
});
