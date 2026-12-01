/**
 * Filtros e ordem da lista da revisão.
 */
import { describe, expect, it } from "vitest";
import { contarParaConferir, filtrarItens, ordenarItens, proximoAConferir, type FiltroRevisao } from "../../src/app/revisao/filtrar";
import type { Tipo } from "../../src/lib/dominio/tipos";
import { campoOk, esquadria } from "./fabrica";

const todos: FiltroRevisao = { vista: "todos", busca: "" };
const j01 = esquadria({ codigo: campoOk("J01"), ambiente: campoOk("Cozinha") });
const p01 = esquadria({ codigo: campoOk("P01"), ambiente: campoOk("Sala"), tipo: campoOk<Tipo>("porta_correr") });
const comConferir = esquadria({ codigo: campoOk("J02"), vidro: { valor: null, status: "conferir", base: "?" } });
const fora = esquadria({ codigo: campoOk("P02"), incluido: false, medida: { valor: null, status: "conferir", base: "?" } });

describe("filtrarItens", () => {
  it("'para conferir' olha qualquer campo com selo conferir ou estimado", () => {
    expect(filtrarItens([j01, comConferir], { ...todos, vista: "conferir" })).toEqual([comConferir]);
    // Fora da relação não entra (bate com o "N para conferir" do topo da revisão).
    expect(filtrarItens([j01, comConferir, fora], { ...todos, vista: "conferir" })).toEqual([comConferir]);
    expect(contarParaConferir([j01, comConferir, fora])).toBe(1);
  });

  it("'fora da relação' mostra só os excluídos", () => {
    expect(filtrarItens([j01, fora], { ...todos, vista: "fora" })).toEqual([fora]);
  });

  it("busca por código ou ambiente, sem ligar para acento e caixa", () => {
    expect(filtrarItens([j01, p01], { ...todos, busca: "COZINHA" })).toEqual([j01]);
    expect(filtrarItens([j01, p01], { ...todos, busca: "p01" })).toEqual([p01]);
    expect(filtrarItens([esquadria({ ambiente: campoOk("Área de serviço") })], { ...todos, busca: "area" })).toHaveLength(1);
  });
});

describe("contarParaConferir", () => {
  it("conta só os itens que estão na relação", () => {
    expect(contarParaConferir([j01, comConferir, fora])).toBe(1);
  });
});

describe("ordenarItens", () => {
  it("ordena por código em ordem natural (J2 antes de J10) e itens sem código no fim", () => {
    const j10 = esquadria({ codigo: campoOk("J10") });
    const j2 = esquadria({ codigo: campoOk("J2") });
    const sem = esquadria({ codigo: { valor: null, status: "conferir", base: "?" } });
    expect(ordenarItens([sem, j10, p01, j2]).map((e) => e.codigo.valor)).toEqual(["J2", "J10", "P01", null]);
  });
});

describe("proximoAConferir", () => {
  it("acha o próximo item da relação com algo a conferir, dando a volta na lista", () => {
    const a = esquadria({ codigo: campoOk("A") });
    const b = esquadria({ codigo: campoOk("B"), vidro: { valor: null, status: "conferir", base: "?" } });
    const c = esquadria({ codigo: campoOk("C") });
    const d = esquadria({ codigo: campoOk("D"), incluido: false, vidro: { valor: null, status: "conferir", base: "?" } });
    expect(proximoAConferir([a, b, c, d], a.id)?.id).toBe(b.id);
    expect(proximoAConferir([a, b, c, d], b.id)?.id).toBe(b.id); // só ele pendente: volta nele
    expect(proximoAConferir([a, c], a.id)).toBeNull();
  });
});
