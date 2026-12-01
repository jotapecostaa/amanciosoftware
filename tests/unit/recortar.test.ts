/**
 * Conversão da caixa da IA (0–1000) para pixels da página, com margem de respiro.
 */
import { describe, expect, it } from "vitest";
import { caixaParaPixels } from "../../src/lib/pdf/caixa";

describe("caixaParaPixels", () => {
  it("converte [ymin, xmin, ymax, xmax] e soma 3% de margem em cada lado da caixa", () => {
    // caixa crua: x=200, y=200, w=400, h=800 → margem 12 px (3% de 400) e 24 px (3% de 800)
    expect(caixaParaPixels([100, 200, 500, 600], 1000, 2000)).toEqual({ x: 188, y: 176, w: 424, h: 848 });
  });

  it("não deixa a caixa sair da imagem", () => {
    expect(caixaParaPixels([0, 0, 1000, 1000], 800, 600)).toEqual({ x: 0, y: 0, w: 800, h: 600 });
  });

  it("aceita caixa com as pontas trocadas", () => {
    expect(caixaParaPixels([500, 600, 100, 200], 1000, 2000)).toEqual({ x: 188, y: 176, w: 424, h: 848 });
  });
});
