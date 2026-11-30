/**
 * Medidas típicas usadas na estimativa grosseira (nível 4 da spec §8).
 */
import { describe, expect, it } from "vitest";
import { MEDIDAS_TIPICAS } from "../../src/data/medidasTipicas";
import { medidaTipica } from "../../src/lib/regras/estimativa";

describe("medidaTipica", () => {
  it("acha a linha do ambiente sem ligar para acento e caixa", () => {
    const m = medidaTipica("janela", "QUARTO 1", MEDIDAS_TIPICAS);
    expect(m?.largura).toEqual([1200, 1500]);
    expect(m?.altura).toEqual([1000, 1200]);
  });

  it("acha 'Sala de estar' na linha da sala", () => {
    expect(medidaTipica("janela", "Sala de estar", MEDIDAS_TIPICAS)?.largura).toEqual([1500, 2500]);
  });

  it("usa a linha sem ambiente quando o ambiente não bate", () => {
    expect(medidaTipica("porta_giro", "Lavanderia", MEDIDAS_TIPICAS)?.altura).toEqual([2100, 2100]);
  });

  it("tipo sem linha na tabela devolve null", () => {
    expect(medidaTipica("fachada", "Fachada norte", MEDIDAS_TIPICAS)).toBeNull();
  });
});
