/**
 * Nome do modelo no padrão do W.Vetro: "Janela de correr 02 folhas", "Porta de correr 04 folhas".
 */
import { describe, expect, it } from "vitest";
import { modeloWVetro } from "../../src/lib/dominio/modeloWVetro";
import type { Tipo } from "../../src/lib/dominio/tipos";
import { campoOk, esquadria } from "./fabrica";

const nome = (tipo: Tipo | null, modelo: string | null, persiana: "sim" | "nao" | null = "nao") =>
  modeloWVetro(esquadria({ tipo: campoOk(tipo), modelo: campoOk(modelo), persiana: campoOk(persiana) }));

describe("modeloWVetro (formato do W.Vetro: MODELO | COMPOSIÇÃO)", () => {
  it.each<[Tipo, string, string]>([
    ["janela", "janela de correr 2 folhas", "JANELA DE CORRER 02 FOLHAS"],
    ["janela", "correr 4 folhas (2 fixas + 2 móveis)", "JANELA DE CORRER 04 FOLHAS | 02 FIXAS + 02 MÓVEIS"],
    ["maxim_ar", "maxim-ar 1 folha com fixo inferior", "MAXIM-AR 01 FOLHA | FIXO INFERIOR"],
    ["janela", "janela de canto de correr 4 folhas", "JANELA DE CANTO DE CORRER 04 FOLHAS"],
    ["janela", "janela de correr 2 folhas com bandeira basculante", "JANELA DE CORRER 02 FOLHAS | BANDEIRA BASCULANTE"],
    ["porta_correr", "porta de correr 4 folhas, 2 fixas laterais", "PORTA DE CORRER 04 FOLHAS | 02 FIXAS LATERAIS"],
    ["porta_giro", "porta de giro 1 folha com bandeira fixa", "PORTA DE GIRO 01 FOLHA | BANDEIRA FIXA"],
    ["porta_correr", "PORTA DE CORRER 04 FOLHAS | BANDEIRA 2 MÓDULOS FIXOS E 2 MÓDULOS MAXIM-AR", "PORTA DE CORRER 04 FOLHAS | BANDEIRA 02 MÓDULOS FIXOS E 02 MÓDULOS MAXIM-AR"],
    ["maxim_ar", "maxim-ar", "MAXIM-AR 01 FOLHA"],
    ["basculante", "basculante 3 folhas", "BASCULANTE 03 FOLHAS"],
  ])("%s / %s → %s", (tipo, modelo, esperado) => expect(nome(tipo, modelo)).toBe(esperado));

  it("preserva a composição lida do projeto (não encaixa em padrão)", () => {
    expect(nome("janela", "maxim-ar 2 folhas sobre fixo, com travessa intermediária")).toBe("MAXIM-AR 02 FOLHAS SOBRE FIXO | TRAVESSA INTERMEDIÁRIA");
  });

  it("persiana integrada entra no nome quando o projeto diz (uma vez só)", () => {
    expect(nome("janela", "janela de correr 2 folhas", "sim")).toBe("JANELA DE CORRER 02 FOLHAS | PERSIANA INTEGRADA");
    expect(nome("janela", "janela de correr 2 folhas com persiana integrada", "sim")).toBe("JANELA DE CORRER 02 FOLHAS | PERSIANA INTEGRADA");
  });

  it("correr sem número de folhas: não inventa o número", () => {
    expect(nome("janela", "janela de correr")).toBe("JANELA DE CORRER");
  });

  it("sem modelo: nome do tipo; outro: texto do projeto; sem nada: a conferir", () => {
    expect(nome("porta_giro", null)).toBe("PORTA DE GIRO 01 FOLHA");
    expect(nome("outro", "Gradil fixo")).toBe("GRADIL FIXO");
    expect(nome(null, null)).toBe("TIPO A CONFERIR");
  });
});
