/**
 * Aprendizado com as correções da revisão: o que a IA leu × o que a Amancio corrigiu.
 */
import { describe, expect, it } from "vitest";
import { acrescentarCorrecao, novaCorrecao, semCorrecao, textoDasCorrecoes } from "../../src/lib/aprendizado";
import { campoOk, esquadria } from "./fabrica";

describe("novaCorrecao", () => {
  it("modelo lido pela IA e corrigido pela pessoa vira correção", () => {
    const antes = esquadria({ modelo: campoOk("JANELA DE CORRER 02 FOLHAS") });
    const depois = { ...antes, modelo: { valor: "JANELA DE CANTO DE CORRER 04 FOLHAS", status: "confirmado" as const, manual: true } };
    expect(novaCorrecao(antes, depois)).toMatchObject({ campo: "modelo", lido: "JANELA DE CORRER 02 FOLHAS", correto: "JANELA DE CANTO DE CORRER 04 FOLHAS" });
  });

  it("mudança de outro campo, ou correção de algo já digitado à mão: não", () => {
    const antes = esquadria();
    expect(novaCorrecao(antes, { ...antes, vidro: campoOk("laminado") })).toBeNull();
    const manual = esquadria({ modelo: { valor: "X", status: "confirmado", manual: true } });
    expect(novaCorrecao(manual, { ...manual, modelo: { valor: "Y", status: "confirmado", manual: true } })).toBeNull();
  });
});

describe("acrescentarCorrecao", () => {
  const c = (lido: string, correto: string) => ({ campo: "modelo" as const, lido, correto, tipo: "janela" as const, data: "2026-12-01" });
  it("sem repetir e guardando as mais recentes (até 40)", () => {
    let lista = acrescentarCorrecao([], c("A", "B"));
    lista = acrescentarCorrecao(lista, c("A", "B"));
    expect(lista).toHaveLength(1);
    for (let i = 0; i < 50; i++) lista = acrescentarCorrecao(lista, c(`L${i}`, `C${i}`));
    expect(lista).toHaveLength(40);
    expect(lista[0]!.lido).toBe("L49");
  });
});

describe("textoDasCorrecoes", () => {
  it("vira instrução para a IA", () => {
    const t = textoDasCorrecoes([{ campo: "modelo", lido: "JANELA DE CORRER 02 FOLHAS", correto: "MAXIM-AR 01 FOLHA | FIXO INFERIOR", tipo: "maxim_ar", data: "2026-12-01" }]);
    expect(t).toContain('leu "JANELA DE CORRER 02 FOLHAS"');
    expect(t).toContain('"MAXIM-AR 01 FOLHA | FIXO INFERIOR"');
  });
  it("sem correções: vazio", () => expect(textoDasCorrecoes([])).toBe(""));
});

describe("semCorrecao", () => {
  it("tira a correção desfeita (mesmo campo, lido e correto) e deixa as outras", () => {
    const a = { campo: "modelo" as const, lido: "X", correto: "Y", tipo: null, data: "2026-12-01" };
    const b = { ...a, correto: "Z" };
    expect(semCorrecao([a, b], { ...a, data: "2026-11-30" })).toEqual([b]);
  });
});
