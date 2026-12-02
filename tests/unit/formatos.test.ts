/**
 * Rótulos da tela: nº do orçamento é opcional.
 */
import { describe, expect, it } from "vitest";
import { duracao, rotuloOrcamento } from "../../src/lib/formatos";

describe("rotuloOrcamento", () => {
  it("com número: 'Orçamento 2026-001'", () => expect(rotuloOrcamento(" 2026-001 ")).toBe("Orçamento 2026-001"));
  it("sem número: avisa que falta", () => expect(rotuloOrcamento("")).toBe("Sem nº de orçamento"));
});

describe("duracao", () => {
  it("segundos e minutos, para mostrar há quanto tempo espera o Google", () => {
    expect(duracao(45_000)).toBe("45 s");
    expect(duracao(65_000)).toBe("1 min 05 s");
    expect(duracao(180_000)).toBe("3 min");
  });
});
