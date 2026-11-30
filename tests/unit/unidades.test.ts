/**
 * Leitura de medidas escritas de jeitos diferentes nos projetos (sempre para mm).
 */
import { describe, expect, it } from "vitest";
import { lerMedida } from "../../src/lib/regras/unidades";

describe("lerMedida", () => {
  it.each([
    ["1,20 x 1,00", 1200, 1000],
    ["120x100", 1200, 1000],
    ["1.200 x 1.000 mm", 1200, 1000],
    ["1,20m x 2,10m", 1200, 2100],
    ["120 x 210 cm", 1200, 2100],
    ["0,60 × 0,60", 600, 600],
    ["L=1,50 H=1,20", 1500, 1200],
    ["2.00 x 2.10", 2000, 2100],
  ])("'%s' vira %i × %i mm", (texto, largura, altura) => {
    expect(lerMedida(texto)).toEqual({ largura, altura });
  });

  it("sem unidade: < 10 é metro, < 400 é centímetro, o resto é milímetro", () => {
    expect(lerMedida("1,5 x 1,2")).toEqual({ largura: 1500, altura: 1200 });
    expect(lerMedida("150 x 120")).toEqual({ largura: 1500, altura: 1200 });
    expect(lerMedida("1500 x 1200")).toEqual({ largura: 1500, altura: 1200 });
  });

  it("texto sem duas medidas devolve null", () => {
    expect(lerMedida("abc")).toBeNull();
    expect(lerMedida("120")).toBeNull();
    expect(lerMedida("")).toBeNull();
  });
});
