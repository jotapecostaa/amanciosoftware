/**
 * Rótulos da tela: nº do orçamento é opcional.
 */
import { describe, expect, it } from "vitest";
import { rotuloOrcamento } from "../../src/lib/formatos";

describe("rotuloOrcamento", () => {
  it("com número: 'Orçamento 2026-001'", () => expect(rotuloOrcamento(" 2026-001 ")).toBe("Orçamento 2026-001"));
  it("sem número: avisa que falta", () => expect(rotuloOrcamento("")).toBe("Sem nº de orçamento"));
});
