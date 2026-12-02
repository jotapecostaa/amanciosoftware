/**
 * Testes das regras de selo: um dado só fica com o selo que pode provar.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { Campo, Medida } from "../../src/lib/dominio/tipos";
import { normalizarEsquadria, validarCampo } from "../../src/lib/dominio/consistencia";
import { esquadriaIaSchema, type EsquadriaIa } from "../../src/lib/dominio/esquemas";

const origem = { arquivoId: "a1", pagina: 3, trecho: "J01 120x100" };

describe("validarCampo", () => {
  it("rebaixa 'confirmado' sem origem para 'conferir'", () => {
    const c = validarCampo<string>({ valor: "J01", status: "confirmado" });
    expect(c.status).toBe("conferir");
    expect(c.base).toContain("sem origem");
  });

  it("mantém 'confirmado' sem origem quando a própria pessoa editou", () => {
    const c = validarCampo<string>({ valor: "J01", status: "confirmado", manual: true });
    expect(c.status).toBe("confirmado");
  });

  it("rebaixa 'estimado' sem base", () => {
    expect(validarCampo<number>({ valor: 2, status: "estimado", confianca: "media" }).status).toBe("conferir");
  });

  it("rebaixa 'estimado' de confiança baixa sem faixa", () => {
    const c = validarCampo<number>({ valor: 2, status: "estimado", base: "típica", confianca: "baixa" });
    expect(c.status).toBe("conferir");
  });

  it("mantém campo coerente como está", () => {
    const medida: Campo<Medida> = {
      valor: { largura: 1200, altura: 1000, referencia: "vao" },
      status: "confirmado",
      origem,
    };
    expect(validarCampo(medida)).toEqual(medida);
  });
});

describe("normalizarEsquadria", () => {
  const ia: EsquadriaIa = {
    codigo: { valor: "J01", status: "confirmado", origem },
    ambiente: { valor: "Quarto 1", status: "confirmado", origem },
    tipo: { valor: "janela", status: "confirmado", origem },
    modelo: { valor: "janela de correr 2 folhas", status: "estimado", base: "desenho da fachada", confianca: "media" },
    material: { valor: "aluminio", status: "confirmado", origem },
    quantidade: { valor: 2, status: "confirmado", origem },
    medida: { valor: { largura: 1200, altura: 1000, referencia: "vao" }, status: "confirmado" },
    vidro: { valor: null, status: "conferir", base: "não informado" },
    acabamento: { valor: "branco", status: "confirmado", origem },
    persiana: { valor: null, status: "conferir", base: "não informado" },
    imagem: { tipo: "projeto", origem: { ...origem, caixa: [100, 100, 400, 400] } },
    observacoesWVetro: "Linha Suprema, correr 2 folhas",
  };

  it("gera item completo, incluído e com selos validados", () => {
    const e = normalizarEsquadria(ia, "p1");
    expect(e.id).toMatch(/\w{8}/);
    expect(e.projetoId).toBe("p1");
    expect(e.incluido).toBe(true);
    expect(e.editadoPorPessoa).toBe(false);
    expect(e.suprema.resultado).toBe("avaliar");
    // medida veio "confirmado" sem origem: precisa virar "conferir"
    expect(e.medida.status).toBe("conferir");
    expect(e.codigo.status).toBe("confirmado");
  });

  const comQuantidade = (q: number, trecho: string) =>
    normalizarEsquadria({ ...ia, codigo: { valor: "P1", status: "confirmado", origem }, quantidade: { valor: q, status: "confirmado", origem: { ...origem, trecho } } }, "p1").quantidade;

  it("contagem dos rótulos na planta é confirmada (a planta é o projeto) e o trecho diz que foi contagem", () => {
    expect(comQuantidade(5, "P1")).toMatchObject({ valor: 5, status: "confirmado", origem: { pagina: 3, trecho: "contagem na planta: 5" } });
    expect(comQuantidade(1, "P1").origem?.trecho).toBe("contagem na planta: 1");
  });

  it("quantidade escrita no quadro fica como está ('09 UNIDADES', 'Q. 4')", () => {
    expect(comQuantidade(9, "09 UNIDADES")).toMatchObject({ status: "confirmado", origem: { trecho: "09 UNIDADES" } });
    expect(comQuantidade(4, "4").origem?.trecho).toBe("4");
  });
});

describe("esquadriaIaSchema", () => {
  it("gera JSON Schema com os campos obrigatórios para a IA", () => {
    const js = z.toJSONSchema(esquadriaIaSchema) as { required: string[] };
    expect(js.required).toEqual(expect.arrayContaining(["codigo", "medida", "material"]));
  });
});
