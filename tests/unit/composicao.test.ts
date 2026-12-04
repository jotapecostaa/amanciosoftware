/**
 * Composição da esquadria lida do nome do modelo (o que o desenho precisa saber).
 */
import { describe, expect, it } from "vitest";
import { lerComposicao } from "../../src/lib/desenho/composicao";
import type { Tipo } from "../../src/lib/dominio/tipos";

const ler = (tipo: Tipo, modelo: string, persiana = false) => lerComposicao(tipo, modelo, persiana);

describe("lerComposicao", () => {
  it("janela de correr 02 folhas", () => {
    expect(ler("janela", "JANELA DE CORRER 02 FOLHAS")).toMatchObject({ abertura: "correr", folhas: 2, fixas: 0 });
  });
  it("porta de correr 04 folhas com 2 fixas: fixas nas pontas", () => {
    expect(ler("porta_correr", "PORTA DE CORRER 04 FOLHAS | 02 FIXAS LATERAIS")).toMatchObject({ abertura: "correr", folhas: 4, fixas: 2, porta: true });
  });
  it("bandeira fixa e bandeira maxim-ar", () => {
    expect(ler("porta_correr", "PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA").bandeira).toBe("fixa");
    expect(ler("janela", "JANELA DE CORRER 02 FOLHAS | BANDEIRA MAXIM-AR")).toMatchObject({ abertura: "correr", bandeira: "maxim" });
  });
  it("maxim-ar com fixo inferior: maxim em cima, peitoril fixo", () => {
    expect(ler("maxim_ar", "MAXIM-AR 01 FOLHA | FIXO INFERIOR")).toMatchObject({ abertura: "maxim", folhas: 1, peitoril: "fixo" });
  });
  it("peitoril fixo de janela de correr", () => {
    expect(ler("janela", "JANELA DE CORRER 02 FOLHAS MÓVEIS | PEITORIL 01 MÓDULO FIXO").peitoril).toBe("fixo");
  });
  it("janela de canto, veneziana, persiana", () => {
    expect(ler("janela", "JANELA DE CANTO DE CORRER 04 FOLHAS").canto).toBe(true);
    expect(ler("janela", "JANELA DE CORRER 03 FOLHAS | VENEZIANA").preenchimento).toBe("veneziana");
    expect(ler("janela", "JANELA DE CORRER 02 FOLHAS", true).persiana).toBe(true);
  });
  it("giro, basculante e fixa", () => {
    expect(ler("porta_giro", "PORTA DE GIRO 01 FOLHA")).toMatchObject({ abertura: "giro", folhas: 1, porta: true });
    expect(ler("basculante", "BASCULANTE 01 FOLHA").abertura).toBe("basculante");
    expect(ler("janela", "JANELA FIXA").abertura).toBe("fixa");
  });
  it("sem nº de folhas: o mais comum da abertura", () => {
    expect(ler("janela", "janela de correr").folhas).toBe(2);
    expect(ler("maxim_ar", "maxim-ar").folhas).toBe(1);
  });
  it("preenchimento: veneziana também pelo vidro; ripado, lambri e chapa (teste real: alçapão de veneziana e porta ripada saíam de vidro)", () => {
    expect(lerComposicao("porta_giro", "PORTA ALÇAPÃO DE ABRIR 01 FOLHA", false, "Veneziana de alumínio").preenchimento).toBe("veneziana");
    expect(ler("porta_giro", "PORTA PIVOTANTE 01 FOLHA | RIPADO")).toMatchObject({ abertura: "pivotante", preenchimento: "ripado" });
    expect(ler("porta_giro", "PORTA DE GIRO 01 FOLHA | LAMBRI").preenchimento).toBe("lambri");
    expect(ler("porta_giro", "PORTA DE GIRO 01 FOLHA | CHAPA CEGA").preenchimento).toBe("chapa");
    expect(lerComposicao("janela", "JANELA DE CORRER 02 FOLHAS", false, "Vidro liso 6 mm").preenchimento).toBe("vidro");
  });
  it("fachada pele de vidro: grade de colunas × linhas, maxim-ar só nos módulos escritos (teste real: saía 1 maxim-ar)", () => {
    const c = ler("fachada", "FACHADA PELE DE VIDRO | 02 COLUNAS X 05 LINHAS | 02 MÓDULOS MAXIM-AR");
    expect(c).toMatchObject({ abertura: "fixa", grade: { colunas: 2, linhas: 5, maxim: 2 } });
    expect(ler("fachada", "FACHADA PELE DE VIDRO QUADRICULADO 2X5").grade).toMatchObject({ colunas: 2, linhas: 5, maxim: 0 });
    expect(ler("janela", "FACHADA PELE DE VIDRO / QUADRICULADO").grade).toEqual({ maxim: 0 });
    expect(ler("janela", "JANELA DE CORRER 02 FOLHAS").grade).toBeUndefined();
  });
});
