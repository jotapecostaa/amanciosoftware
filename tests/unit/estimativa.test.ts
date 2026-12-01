/**
 * Medidas típicas usadas na estimativa grosseira (nível 4 da spec §8).
 */
import { describe, expect, it } from "vitest";
import { MEDIDAS_TIPICAS } from "../../src/data/medidasTipicas";
import { alturaPadraoDe, medidaTipica } from "../../src/lib/regras/estimativa";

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

describe("garantirMedida (todo item sai com medida)", async () => {
  const { garantirMedida } = await import("../../src/lib/regras/estimativa");
  const { esquadria, campoOk } = await import("./fabrica");
  const semMedida = { valor: null, status: "conferir" as const, base: "Sem cota" };

  it("sem medida: usa a medida típica do tipo e ambiente, estimada, confiança baixa, com faixa e base", () => {
    const e = garantirMedida(esquadria({ medida: semMedida }), MEDIDAS_TIPICAS);
    expect(e.medida.valor).toEqual({ largura: 1350, altura: 1200, referencia: "vao" }); // quarto: 1.200–1.500, padrão 1.200
    expect(e.medida).toMatchObject({ status: "estimado", confianca: "baixa" });
    expect(e.medida.faixa).toEqual([
      { largura: 1200, altura: 1000, referencia: "vao" },
      { largura: 1500, altura: 1200, referencia: "vao" },
    ]);
    expect(e.medida.base).toMatch(/medida típica/i);
  });

  it("tipo sem linha na tabela: usa a de janela e avisa", () => {
    const e = garantirMedida(esquadria({ tipo: campoOk("fachada"), medida: semMedida }), MEDIDAS_TIPICAS);
    expect(e.medida.valor).not.toBeNull();
    expect(e.medida.base).toMatch(/janela/i);
  });

  it("com medida: não mexe", () => {
    const e = esquadria();
    expect(garantirMedida(e, MEDIDAS_TIPICAS)).toBe(e);
  });
});

describe("alturaPadraoDe", () => {
  it("campo apagado em Ajustes (0 ou vazio) não vira altura 0: usa o meio da faixa", () => {
    const linha = { tipo: "janela" as const, largura: [1000, 1500] as [number, number], altura: [1000, 1200] as [number, number] };
    expect(alturaPadraoDe({ ...linha, alturaPadrao: 0 })).toBe(1100);
    expect(alturaPadraoDe(linha)).toBe(1100);
    expect(alturaPadraoDe({ ...linha, alturaPadrao: 1150 })).toBe(1150);
  });
});
