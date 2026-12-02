// @vitest-environment node
/**
 * Conversa do Deca com o banco: a resposta demora, e a pessoa pode editar ou apagar
 * itens enquanto isso. A ação do Deca não pode apagar o que a pessoa fez.
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { desfazer, registrarPergunta, responder } from "../../src/app/deca/conversa";
import type { Conversador } from "../../src/app/deca/conversador";
import { banco } from "../../src/lib/db/banco";
import * as repo from "../../src/lib/db/repositorio";
import { campoOk, esquadria } from "./fabrica";

/** Conversador que só responde quando o teste mandar (simula a espera do Gemini). */
function conversadorLento(acoes: unknown[]) {
  let soltar!: () => void;
  const espera = new Promise<void>((r) => (soltar = r));
  const conversador: Conversador = {
    async responder() {
      await espera;
      return { resposta: "Feito.", acoes };
    },
  };
  return { conversador, soltar };
}

async function preparar() {
  const p = await repo.criarProjeto({ cliente: "T", numeroOrcamento: "1" });
  const item = esquadria({ projetoId: p.id });
  await repo.salvarItens(p.id, [item]);
  await registrarPergunta("J01 com 3 unidades", p.id);
  return { projetoId: p.id, item };
}

beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
});

describe("Deca com a pessoa editando enquanto ele pensa", () => {
  it("a edição feita durante a espera fica; o Deca muda só o campo que pediram", async () => {
    const { projetoId, item } = await preparar();
    const { conversador, soltar } = conversadorLento([{ tipo: "alterar_item", item: "J01", campos: { quantidade: 3 } }]);
    const resposta = responder({ conversador, projetoId, tela: "Revisão" });
    await new Promise((r) => setTimeout(r, 10));
    await repo.salvarItens(projetoId, [{ ...(await banco.itens.get(item.id))!, ambiente: { ...campoOk("Suíte"), manual: true } }]);
    soltar();
    const r = await resposta;

    const final = (await banco.itens.get(item.id))!;
    expect(final.ambiente.valor).toBe("Suíte");
    expect(final.quantidade.valor).toBe(3);

    // Desfazer volta só a quantidade; a edição da pessoa continua.
    expect(await desfazer(r.desfazer[0]!)).toBe(true);
    const desfeito = (await banco.itens.get(item.id))!;
    expect(desfeito.quantidade.valor).toBe(1);
    expect(desfeito.ambiente.valor).toBe("Suíte");
  });

  it("item apagado durante a espera: não volta a existir e a resposta diz que não deu", async () => {
    const { projetoId, item } = await preparar();
    const { conversador, soltar } = conversadorLento([{ tipo: "alterar_item", item: "J01", campos: { quantidade: 3 } }]);
    const resposta = responder({ conversador, projetoId, tela: "Revisão" });
    await new Promise((r) => setTimeout(r, 10));
    await repo.removerItem(item.id);
    soltar();
    const r = await resposta;

    expect(await banco.itens.get(item.id)).toBeUndefined();
    expect(r.desfazer[0]).toBeUndefined();
    const conversa = await repo.lerAjuste<{ resultados?: { ok: boolean; texto: string }[] }[]>(`deca.conversa.${projetoId}`, []);
    expect(conversa.at(-1)?.resultados?.[0]).toMatchObject({ ok: false });
  });

  it("Parar enquanto pensa: a resposta que chegar depois não muda nada", async () => {
    const { projetoId, item } = await preparar();
    const { conversador, soltar } = conversadorLento([{ tipo: "alterar_item", item: "J01", campos: { quantidade: 3 } }]);
    const controle = new AbortController();
    const resposta = responder({ conversador, projetoId, tela: "Revisão", sinal: controle.signal });
    controle.abort();
    soltar();
    await expect(resposta).rejects.toMatchObject({ name: "AbortError" });
    expect((await banco.itens.get(item.id))!.quantidade.valor).toBe(1);
  });
});
