/**
 * Nome do modelo no padrão do W.Vetro: "Janela de correr 02 folhas", "Porta de correr 04 folhas".
 */
import { describe, expect, it } from "vitest";
import { modeloWVetro } from "../../src/lib/dominio/modeloWVetro";
import type { Tipo } from "../../src/lib/dominio/tipos";
import { campoOk, esquadria } from "./fabrica";

const nome = (tipo: Tipo | null, modelo: string | null, persiana: "sim" | "nao" | null = "nao") =>
  modeloWVetro(esquadria({ tipo: campoOk(tipo), modelo: campoOk(modelo), persiana: campoOk(persiana) }));

describe("modeloWVetro", () => {
  it.each<[Tipo, string, string]>([
    ["janela", "janela de correr 2 folhas", "Janela de correr 02 folhas"],
    ["janela", "correr 4 folhas (2 fixas + 2 móveis)", "Janela de correr 04 folhas (2 fixas + 2 móveis)"],
    ["maxim_ar", "maxim-ar 1 folha com fixo inferior", "Maxim-ar 01 folha com fixo inferior"],
    ["janela", "janela de canto de correr 4 folhas", "Janela de canto de correr 04 folhas"],
    ["janela", "janela de correr 2 folhas com bandeira basculante", "Janela de correr 02 folhas com bandeira basculante"],
    ["porta_correr", "porta de correr 4 folhas, 2 fixas laterais", "Porta de correr 04 folhas, 2 fixas laterais"],
    ["porta_giro", "porta de giro 1 folha com bandeira fixa", "Porta de giro 01 folha com bandeira fixa"],
    ["maxim_ar", "maxim-ar", "Maxim-ar 01 folha"],
    ["basculante", "basculante 3 folhas", "Basculante 03 folhas"],
  ])("%s / %s → %s", (tipo, modelo, esperado) => expect(nome(tipo, modelo)).toBe(esperado));

  it("preserva a composição lida do projeto (não encaixa em padrão)", () => {
    expect(nome("janela", "maxim-ar 2 folhas sobre fixo, com travessa intermediária")).toBe("Maxim-ar 02 folhas sobre fixo, com travessa intermediária");
  });

  it("persiana integrada entra no nome quando o projeto diz", () => {
    expect(nome("janela", "janela de correr 2 folhas", "sim")).toBe("Janela de correr 02 folhas com persiana integrada");
    expect(nome("janela", "janela de correr 2 folhas com persiana integrada", "sim")).toBe("Janela de correr 02 folhas com persiana integrada");
  });

  it("correr sem número de folhas: não inventa o número", () => {
    expect(nome("janela", "janela de correr")).toBe("Janela de correr");
  });

  it("sem modelo: nome do tipo; outro: texto do projeto; sem nada: a conferir", () => {
    expect(nome("porta_giro", null)).toBe("Porta de giro 01 folha");
    expect(nome("outro", "Gradil fixo")).toBe("Gradil fixo");
    expect(nome(null, null)).toBe("Tipo a conferir");
  });
});
