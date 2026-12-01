/**
 * Edição na revisão: o que a pessoa digita vira "Editado"; apagar vira "conferir";
 * aceitar uma estimativa confirma sem mudar o valor; medida nova reavalia a Suprema.
 */
import { describe, expect, it } from "vitest";
import { aceitarCampo, confirmarItem, editarCampo, novoItemManual } from "../../src/app/revisao/edicao";
import type { RegraSuprema } from "../../src/lib/regras/suprema";
import { comMedida, esquadria } from "./fabrica";

const regra: RegraSuprema = { id: "r", tipo: "janela", descricao: "Janela", alturaMax: 1750, fonte: "Catálogo 2026", data: "2026-12-01", confiavel: true };

describe("editarCampo", () => {
  it("valor digitado fica confirmado e marcado como manual", () => {
    const e = editarCampo(esquadria(), "vidro", "Laminado 8 mm", [regra]);
    expect(e.vidro).toMatchObject({ valor: "Laminado 8 mm", status: "confirmado", manual: true });
    expect(e.editadoPorPessoa).toBe(true);
  });

  it("apagar o valor deixa 'conferir' com o motivo informado", () => {
    const e = editarCampo(esquadria(), "persiana", null, [regra], "Não informado no projeto");
    expect(e.persiana).toMatchObject({ valor: null, status: "conferir", base: "Não informado no projeto" });
  });

  it("nova medida reavalia a Suprema", () => {
    const antes = esquadria({ medida: comMedida(1200, 1700) });
    const depois = editarCampo(antes, "medida", { largura: 1200, altura: 1900, referencia: "vao" }, [regra]);
    expect(depois.suprema.resultado).toBe("nao_atende");
  });
});

describe("aceitarCampo", () => {
  it("confirma a estimativa sem mudar o valor", () => {
    const e = aceitarCampo(esquadria({ medida: comMedida(1200, 1000, "estimado") }), "medida", [regra]);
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
    const r = confirmarItem(e, [regra]);
    expect(r.medida.status).toBe("confirmado");
    expect(r.persiana.status).toBe("confirmado");
    expect(r.vidro.status).toBe("conferir");
    expect(r.editadoPorPessoa).toBe(true);
  });
});
