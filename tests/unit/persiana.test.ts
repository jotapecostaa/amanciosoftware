/**
 * Acionamento da persiana integrada (vai no PDF): motorizada, manual ou não informado.
 */
import { describe, expect, it } from "vitest";
import { acionamentoPersiana } from "../../src/lib/dominio/persiana";
import { campoOk, esquadria } from "./fabrica";

const comPersiana = (modelo: string, observacoesWVetro = "") =>
  esquadria({ persiana: campoOk<"sim" | "nao">("sim"), modelo: campoOk(modelo), observacoesWVetro });

describe("acionamentoPersiana", () => {
  it("motorizada quando o projeto diz motor, automatizada ou elétrica", () => {
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS | PERSIANA INTEGRADA MOTORIZADA"))).toBe("motorizada");
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS", "persiana automatizada"))).toBe("motorizada");
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS", "Persiana elétrica com controle"))).toBe("motorizada");
  });
  it("manual quando diz manual, fita ou manivela", () => {
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS | PERSIANA INTEGRADA MANUAL"))).toBe("manual");
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS", "recolhedor de fita"))).toBe("manual");
  });
  it("sem persiana ou sem texto: null (não inventa)", () => {
    expect(acionamentoPersiana(comPersiana("JANELA DE CORRER 02 FOLHAS"))).toBeNull();
    expect(acionamentoPersiana(esquadria({ observacoesWVetro: "motorizada" }))).toBeNull();
  });
});
