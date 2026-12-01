/**
 * Edição na revisão: o que a pessoa digita vira "Editado"; apagar vira "conferir";
 * aceitar uma estimativa confirma sem mudar o valor; medida nova reavalia a Suprema.
 */
import { describe, expect, it } from "vitest";
import { aceitarCampo, confirmarItem, editarCampo, medirNaPlanta, novoItemManual } from "../../src/app/revisao/edicao";
import type { RegraSuprema } from "../../src/lib/regras/suprema";
import { comMedida, esquadria } from "./fabrica";

const regra: RegraSuprema = { id: "r", tipo: "janela", descricao: "Janela", alturaMax: 1750, fonte: "Catálogo 2026", data: "2026-12-01", confiavel: true };
const suprema = { regras: [regra], pressao: 80 };

describe("editarCampo", () => {
  it("valor digitado fica confirmado e marcado como manual", () => {
    const e = editarCampo(esquadria(), "vidro", "Laminado 8 mm", suprema);
    expect(e.vidro).toMatchObject({ valor: "Laminado 8 mm", status: "confirmado", manual: true });
    expect(e.editadoPorPessoa).toBe(true);
  });

  it("apagar o valor deixa 'conferir' com o motivo informado", () => {
    const e = editarCampo(esquadria(), "persiana", null, suprema, "Não informado no projeto");
    expect(e.persiana).toMatchObject({ valor: null, status: "conferir", base: "Não informado no projeto" });
  });

  it("nova medida reavalia a Suprema", () => {
    const antes = esquadria({ medida: comMedida(1200, 1700) });
    const depois = editarCampo(antes, "medida", { largura: 1200, altura: 1900, referencia: "vao" }, suprema);
    expect(depois.suprema.resultado).toBe("nao_atende");
  });
});

describe("aceitarCampo", () => {
  it("confirma a estimativa sem mudar o valor", () => {
    const e = aceitarCampo(esquadria({ medida: comMedida(1200, 1000, "estimado") }), "medida", suprema);
    expect(e.medida).toMatchObject({ status: "confirmado", manual: true, valor: { largura: 1200, altura: 1000 } });
    expect(e.suprema.resultado).toBe("atende");
  });
});

describe("novoItemManual", () => {
  it("cria item vazio, na relação, com todos os campos para conferir", () => {
    const e = novoItemManual("p1");
    expect(e.projetoId).toBe("p1");
    expect(e.incluido).toBe(true);
    expect(e.codigo.status).toBe("conferir");
    expect(e.imagem.tipo).toBe("ilustrativa");
  });
});

describe("confirmarItem", () => {
  it("confirma todos os campos com valor e deixa os vazios em 'conferir'", () => {
    const e = esquadria({
      medida: comMedida(1200, 1000, "estimado"),
      persiana: { valor: "nao", status: "estimado", base: "observação", confianca: "alta" },
      vidro: { valor: null, status: "conferir", base: "não informado" },
    });
    const r = confirmarItem(e, suprema);
    expect(r.medida.status).toBe("confirmado");
    expect(r.persiana.status).toBe("confirmado");
    expect(r.vidro.status).toBe("conferir");
    expect(r.editadoPorPessoa).toBe(true);
  });
});

describe("medirNaPlanta (régua manual)", () => {
  const tabela = [{ tipo: "janela" as const, ambiente: "quarto", largura: [1200, 1500] as [number, number], altura: [1000, 1200] as [number, number], alturaPadrao: 1200 }];
  const onde = { arquivoId: "a1", pagina: 2, cotaMm: 4000 };

  it("largura medida + item sem medida: usa a altura padrão e fica estimado com a base", () => {
    const e = medirNaPlanta(esquadria({ medida: { valor: null, status: "conferir", base: "sem cota" } }), "largura", 1480, onde, tabela, suprema);
    expect(e?.medida).toMatchObject({ valor: { largura: 1480, altura: 1200, referencia: "vao" }, status: "estimado", confianca: "media" });
    expect(e?.medida.base).toContain("régua");
    expect(e?.medida.base).toContain("4.000 mm");
    expect(e?.medida.base).toContain("altura padrão");
    expect(e?.editadoPorPessoa).toBe(true);
  });

  it("altura medida mantém a largura que já existia", () => {
    const e = medirNaPlanta(esquadria({ medida: comMedida(1500, 1000, "estimado") }), "altura", 1150, onde, tabela, suprema);
    expect(e?.medida.valor).toMatchObject({ largura: 1500, altura: 1150 });
  });

  it("sem medida e sem altura padrão do tipo: não inventa (null)", () => {
    const e = esquadria({ tipo: { valor: "fachada", status: "confirmado", manual: true }, medida: { valor: null, status: "conferir", base: "x" } });
    expect(medirNaPlanta(e, "largura", 3000, onde, tabela, suprema)).toBeNull();
  });
});
