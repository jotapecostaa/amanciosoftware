/**
 * Deca: ações que ele pede (mudar item, lembrar, esquecer), a instrução com o
 * projeto aberto, a leitura da resposta e o histórico enviado ao Gemini.
 */
import { describe, expect, it } from "vitest";
import { aplicarAcoes, desfazerNoItem, refsDosItens, type ContextoAcoes } from "../../src/app/deca/acoes";
import { editarCampo } from "../../src/app/revisao/edicao";
import { paraConteudos } from "../../src/app/deca/conversador";
import { historicoParaIa } from "../../src/app/deca/conversa";
import { instrucaoDeca } from "../../src/app/deca/instrucao";
import { lerRespostaDeca } from "../../src/app/deca/resposta";
import { novaMemoria } from "../../src/lib/memoria";
import { CONFIG_SUPREMA_PADRAO } from "../../src/lib/regras/configSuprema";
import { campoOk, esquadria } from "./fabrica";

const ctx = (sobre: Partial<ContextoAcoes> = {}): ContextoAcoes => ({
  projetoId: "p1",
  itens: [esquadria({ codigo: campoOk("J01") }), esquadria({ codigo: campoOk("J02") })],
  memorias: [],
  suprema: CONFIG_SUPREMA_PADRAO,
  ...sobre,
});

describe("refsDosItens", () => {
  it("código único vira a ref; código repetido ou ausente vira a posição", () => {
    const itens = [esquadria({ codigo: campoOk("J01") }), esquadria({ codigo: campoOk("P01") }), esquadria({ codigo: campoOk("p01") }), esquadria({ codigo: campoOk<string>(null) })];
    expect(refsDosItens(itens).map((r) => r.ref)).toEqual(["J01", "#2", "#3", "#4"]);
  });
});

describe("aplicarAcoes", () => {
  it("muda o item pedido como a revisão faria (confirmado, editado, Suprema reavaliada) e diz o que mudou", () => {
    const c = ctx();
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "j02", campos: { modelo: "janela de correr 04 folhas", largura: 2400 } }], c);
    expect(r.itens).toHaveLength(1);
    const novo = r.itens[0]!;
    expect(novo.id).toBe(c.itens[1]!.id);
    expect(novo.modelo).toMatchObject({ valor: "JANELA DE CORRER 04 FOLHAS", status: "confirmado", manual: true });
    expect(novo.medida.valor).toEqual({ largura: 2400, altura: 1000, referencia: "vao" });
    expect(novo.editadoPorPessoa).toBe(true);
    expect(novo.suprema.nota).not.toBe("Ainda não avaliada");
    expect(r.resultados).toMatchObject([{ ok: true, texto: "j02: modelo JANELA DE CORRER 04 FOLHAS · medida 2.400 × 1.000 mm", desfazer: { tipo: "item", antes: c.itens[1], depois: novo } }]);
  });

  it("correção de modelo lido pela IA vira aprendizado", () => {
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { modelo: "JANELA DE CANTO DE CORRER 04 FOLHAS" } }], ctx());
    expect(r.correcoes).toMatchObject([{ campo: "modelo", correto: "JANELA DE CANTO DE CORRER 04 FOLHAS" }]);
  });

  it("item que não existe, valor absurdo ou sem projeto aberto: não muda e diz o motivo", () => {
    const r = aplicarAcoes(
      [
        { tipo: "alterar_item", item: "J09", campos: { vidro: "laminado" } },
        { tipo: "alterar_item", item: "J01", campos: { altura: 12, quantidade: 0 } },
      ],
      ctx(),
    );
    expect(r.itens).toHaveLength(0);
    expect(r.resultados.map((x) => x.ok)).toEqual([false, false]);
    expect(r.resultados[0]!.texto).toContain("Não achei o item J09");
    expect(r.resultados[1]!.texto).toContain("quantidade 0 não serve");
    expect(r.resultados[1]!.texto).toContain("medida fora do normal");

    const semProjeto = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { vidro: "x" } }], ctx({ projetoId: null, itens: [] }));
    expect(semProjeto.resultados[0]).toMatchObject({ ok: false, texto: "Abra um projeto para eu mudar os itens dele." });
  });

  it("medida nova sem a outra dimensão e sem medida atual: pede a que falta", () => {
    const item = esquadria({ codigo: campoOk("J01"), medida: { valor: null, status: "conferir", base: "sem cota" } });
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { largura: 1500 } }], ctx({ itens: [item] }));
    expect(r.resultados[0]!.texto).toContain("falta a altura");
  });

  it("tirar da relação", () => {
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "#1", campos: { naRelacao: false } }], ctx());
    expect(r.itens[0]!.incluido).toBe(false);
    expect(r.resultados[0]!.texto).toBe("#1: saiu da relação");
  });

  it("lembrar: geral ou só do projeto aberto; esquecer pelo id", () => {
    const r = aplicarAcoes(
      [
        { tipo: "lembrar", texto: "Janela de banheiro é maxim-ar", escopo: "geral" },
        { tipo: "lembrar", texto: "Cliente quer vidro laminado", escopo: "projeto" },
      ],
      ctx(),
    );
    expect(r.memorias.map((m) => [m.texto, m.projetoId])).toEqual([
      ["Cliente quer vidro laminado", "p1"],
      ["Janela de banheiro é maxim-ar", null],
    ]);
    expect(r.resultados[1]!.texto).toBe("Guardei para este projeto: Cliente quer vidro laminado");

    const velha = novaMemoria("velha", null);
    const e = aplicarAcoes([{ tipo: "esquecer", memoria: velha.id }], ctx({ memorias: [velha] }));
    expect(e.memorias).toEqual([]);
    expect(e.resultados[0]).toMatchObject({ ok: true, desfazer: { tipo: "esqueceu", memoria: velha } });
  });

  it("sem projeto aberto, nota 'do projeto' vira hábito geral", () => {
    const r = aplicarAcoes([{ tipo: "lembrar", texto: "x", escopo: "projeto" }], ctx({ projetoId: null }));
    expect(r.memorias[0]!.projetoId).toBeNull();
  });
});

describe("desfazer o que o Deca mudou", () => {
  it("volta só os campos que o Deca mudou: o que a pessoa editou depois fica", () => {
    const c = ctx();
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { modelo: "JANELA DE CORRER 04 FOLHAS" } }], c);
    const d = r.resultados[0]!.desfazer!;
    expect(d.tipo).toBe("item");
    if (d.tipo !== "item") return;
    const depoisAMao = editarCampo(r.itens[0]!, "vidro", "laminado 8 mm", CONFIG_SUPREMA_PADRAO);
    const voltou = desfazerNoItem(depoisAMao, d, CONFIG_SUPREMA_PADRAO);
    expect(voltou.modelo).toEqual(c.itens[0]!.modelo);
    expect(voltou.vidro.valor).toBe("laminado 8 mm");
    expect(voltou.editadoPorPessoa).toBe(true);
  });

  it("sem mexer depois, volta exatamente como era; campo mudado de novo à mão não é desfeito", () => {
    const c = ctx();
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { modelo: "JANELA DE CORRER 04 FOLHAS" } }], c);
    const d = r.resultados[0]!.desfazer!;
    if (d.tipo !== "item") throw new Error("esperava item");
    expect(desfazerNoItem(r.itens[0]!, d, CONFIG_SUPREMA_PADRAO)).toEqual(c.itens[0]);
    const outroModelo = editarCampo(r.itens[0]!, "modelo", "JANELA DE CORRER 06 FOLHAS", CONFIG_SUPREMA_PADRAO);
    expect(desfazerNoItem(outroModelo, d, CONFIG_SUPREMA_PADRAO).modelo.valor).toBe("JANELA DE CORRER 06 FOLHAS");
  });

  it("a correção de modelo que virou aprendizado vai junto no desfazer", () => {
    const r = aplicarAcoes([{ tipo: "alterar_item", item: "J01", campos: { modelo: "JANELA DE CANTO DE CORRER 04 FOLHAS" } }], ctx());
    expect(r.resultados[0]!.desfazer).toMatchObject({ tipo: "item", correcao: { campo: "modelo", correto: "JANELA DE CANTO DE CORRER 04 FOLHAS" } });
  });
});

describe("instrucaoDeca", () => {
  it("leva o projeto com a ref de cada item, a memória com id e a regra de que cada projeto é um projeto", () => {
    const memoria = novaMemoria("Janela de banheiro é maxim-ar", null);
    const texto = instrucaoDeca({
      tela: "Revisão do projeto",
      projeto: { id: "p1", cliente: "Construtora Alfa", numeroOrcamento: "", criadoEm: "2026-12-01", etapa: "revisao", arquivos: [] },
      itens: [esquadria({ codigo: campoOk("J01"), incluido: false })],
      memorias: [memoria],
      hoje: "2026-12-01",
    });
    expect(texto).toContain("Cliente Construtora Alfa · Sem nº de orçamento · 1 itens (0 na relação)");
    expect(texto).toMatch(/- \[J01\] \| Quarto 1 \| JANELA DE CORRER 02 FOLHAS \|.*FORA DA RELAÇÃO/);
    expect(texto).toContain(`(id ${memoria.id}) [hábito geral] Janela de banheiro é maxim-ar`);
    expect(texto).toContain("Cada projeto é um projeto");
    expect(texto).toContain("TELA ATUAL: Revisão do projeto");
  });

  it("quando perguntam quem ele é: braço direito do seu Amancio, 100 janelas numa manhã", () => {
    const texto = instrucaoDeca({ tela: "Início", projeto: null, itens: [], memorias: [], hoje: "2026-12-01" });
    expect(texto).toContain("braço direito do seu Amancio");
    expect(texto).toContain("100 janelas em uma manhã");
  });

  it("sem projeto aberto, diz isso", () => {
    expect(instrucaoDeca({ tela: "Início", projeto: null, itens: [], memorias: [], hoje: "2026-12-01" })).toContain("Nenhum projeto aberto.");
  });
});

describe("lerRespostaDeca", () => {
  it("aceita a resposta no formato; com ações inválidas, fica só o texto; sem texto, null", () => {
    expect(lerRespostaDeca({ resposta: "ok", acoes: [{ tipo: "lembrar", texto: "x" }] })?.acoes).toHaveLength(1);
    expect(lerRespostaDeca({ resposta: "ok", acoes: [{ tipo: "apagar_tudo" }] })).toEqual({ resposta: "ok", acoes: [] });
    expect(lerRespostaDeca(null)).toBeNull();
    expect(lerRespostaDeca({ acoes: [] })).toBeNull();
  });
});

describe("histórico para o Gemini", () => {
  it("começa pela pessoa e junta falas seguidas do mesmo autor", () => {
    const c = paraConteudos([
      { autor: "deca", texto: "oi" },
      { autor: "pessoa", texto: "a" },
      { autor: "pessoa", texto: "b" },
      { autor: "deca", texto: "c" },
    ]);
    expect(c).toEqual([
      { role: "user", parts: [{ text: "a" }, { text: "b" }] },
      { role: "model", parts: [{ text: "c" }] },
    ]);
  });

  it("a fala do Deca leva junto o que ele fez", () => {
    const h = historicoParaIa([{ id: "1", autor: "deca", texto: "Pronto.", resultados: [{ ok: true, texto: "J01: vidro laminado" }] }]);
    expect(h[0]!.texto).toBe("Pronto.\n[feito: J01: vidro laminado]");
  });
});
