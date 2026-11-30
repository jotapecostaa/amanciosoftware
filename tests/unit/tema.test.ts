/**
 * Testes do controle de tema (claro, escuro, sistema).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { aplicarTema, lerTema, salvarTema } from "../../src/lib/tema";

function simularSistemaEscuro(escuro: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (q: string) => ({ matches: escuro && q.includes("dark"), media: q }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("tema", () => {
  it("aplica o tema escuro escolhido", () => {
    simularSistemaEscuro(false);
    aplicarTema("escuro");
    expect(document.documentElement.dataset.theme).toBe("escuro");
  });

  it("segue o sistema operacional quando o tema é 'sistema'", () => {
    simularSistemaEscuro(true);
    aplicarTema("sistema");
    expect(document.documentElement.dataset.theme).toBe("escuro");
  });

  it("volta para 'sistema' quando o armazenamento do navegador falha", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(lerTema()).toBe("sistema");
  });

  it("salva a escolha e lê de volta", () => {
    simularSistemaEscuro(false);
    salvarTema("claro");
    expect(lerTema()).toBe("claro");
    expect(document.documentElement.dataset.theme).toBe("claro");
  });
});
