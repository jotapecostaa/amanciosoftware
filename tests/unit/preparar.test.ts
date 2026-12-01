// @vitest-environment node
/**
 * Antes do PDF: todo item da relação com medida e Suprema avaliada pelas regras atuais.
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { banco } from "../../src/lib/db/banco";
import * as repo from "../../src/lib/db/repositorio";
import { prepararItensDaRelacao } from "../../src/lib/relacao/preparar";
import { comMedida, esquadria } from "./fabrica";

beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
});

describe("prepararItensDaRelacao", () => {
  it("completa a medida que falta, reavalia a Suprema, salva e devolve só os da relação", async () => {
    const p = await repo.criarProjeto({ cliente: "C", numeroOrcamento: "" });
    const semMedida = esquadria({ projetoId: p.id, medida: { valor: null, status: "conferir", base: "sem cota" } });
    const larga = esquadria({ projetoId: p.id, medida: comMedida(3000, 1200) });
    const fora = esquadria({ projetoId: p.id, incluido: false });
    await repo.salvarItens(p.id, [semMedida, larga, fora]);

    const itens = await prepararItensDaRelacao(p.id);
    expect(itens).toHaveLength(2);
    expect(itens.every((e) => e.medida.valor)).toBe(true);
    expect(itens.find((e) => e.id === larga.id)?.suprema.sugestao).toMatch(/04 folhas/);
    const salvo = (await repo.listarItens(p.id)).find((e) => e.id === semMedida.id);
    expect(salvo?.medida.status).toBe("estimado");
  });
});
