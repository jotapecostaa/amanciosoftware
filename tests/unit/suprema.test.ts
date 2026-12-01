/**
 * Avaliação da linha Suprema: decidida por regra com fonte, nunca por chute.
 */
import { describe, expect, it } from "vitest";
import { avaliarSuprema, type RegraSuprema } from "../../src/lib/regras/suprema";
import { campoOk, comMedida, esquadria } from "./fabrica";

const regraConfiavel: RegraSuprema = {
  id: "jcr-altura",
  tipo: "janela",
  descricao: "Janela de correr",
  alturaMax: 1750,
  fonte: "Catálogo do fornecedor 2026",
  data: "2026-12-01",
  confiavel: true,
};
const regraNaoOficial: RegraSuprema = { ...regraConfiavel, id: "blog", fonte: "Blog FG Esquadrias", confiavel: false };

describe("avaliarSuprema", () => {
  it("sem medida: avaliar", () => {
    const e = esquadria({ medida: { valor: null, status: "conferir", base: "não informado" } });
    expect(avaliarSuprema(e, [regraConfiavel]).resultado).toBe("avaliar");
  });

  it("sem regra para o tipo: avaliar, dizendo que não há regra", () => {
    const r = avaliarSuprema(esquadria({ tipo: campoOk("fachada") }), [regraConfiavel]);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toMatch(/sem regra cadastrada/i);
  });

  it("regra de fonte não confiável: só avaliar, citando a fonte e o limite", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700) }), [regraNaoOficial]);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toContain("Blog FG Esquadrias");
    expect(r.nota).toContain("1750");
  });

  it("dentro do limite de fonte confiável: atende, com a regra usada", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700) }), [regraConfiavel]);
    expect(r.resultado).toBe("atende");
    expect(r.regraId).toBe("jcr-altura");
  });

  it("acima do limite: não atende, dizendo o excesso em mm", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1800) }), [regraConfiavel]);
    expect(r.resultado).toBe("nao_atende");
    expect(r.nota).toContain("50 mm");
  });

  it("medida estimada dentro do limite: atende, mas pede conferência", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1200, 1700, "estimado") }), [regraConfiavel]);
    expect(r.resultado).toBe("atende");
    expect(r.nota).toContain("medida estimada, conferir");
  });

  it("medida marcada para conferir: avaliar", () => {
    const e = esquadria({ medida: { ...comMedida(1200, 1700), status: "conferir", base: "divergência" } });
    expect(avaliarSuprema(e, [regraConfiavel]).resultado).toBe("avaliar");
  });
});

describe("avaliarSuprema com curvas do catálogo (largura × altura por pressão)", () => {
  const curva: RegraSuprema = {
    id: "jcr2-simples",
    tipo: "janela",
    descricao: "Janela de correr 2 folhas, perfis simples",
    perfis: "SU-0040/0041",
    curvas: [
      { pressao: 80, pontos: [[1000, 1500], [2000, 1200]] },
      { pressao: 120, pontos: [[1000, 1300], [2000, 1000]] },
    ],
    fonte: "Catálogo técnico Alcoa",
    pagina: 20,
    data: "2004-08-01",
    confiavel: true,
  };
  const reforcada: RegraSuprema = { ...curva, id: "jcr2-reforco", descricao: "Janela de correr 2 folhas, com reforço", perfis: "SU-0049", curvas: [{ pressao: 80, pontos: [[1000, 2600], [2000, 2200]] }] };

  it("abaixo da curva da pressão da obra: atende e diz até que pressão vai", () => {
    // em L = 1500 a curva de 80 dá 1350 e a de 120 dá 1150
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 1100) }), [curva], 80);
    expect(r.resultado).toBe("atende");
    expect(r.nota).toContain("até 120 kg/m²");
    expect(r.nota).toContain("pág. 20");
  });

  it("acima da curva: não atende, dizendo a altura máxima naquela largura", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 1400) }), [curva], 80);
    expect(r.resultado).toBe("nao_atende");
    expect(r.nota).toContain("1.350 mm");
  });

  it("pressão da obra maior que a suportada: não atende", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 1200) }), [curva], 120);
    expect(r.resultado).toBe("nao_atende");
  });

  it("largura além do diagrama: não atende", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(2300, 900) }), [curva], 80);
    expect(r.resultado).toBe("nao_atende");
    expect(r.nota).toMatch(/largura/i);
  });

  it("não cabe no perfil simples mas cabe com reforço: atende citando o reforço", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 2000) }), [curva, reforcada], 80);
    expect(r.resultado).toBe("atende");
    expect(r.regraId).toBe("jcr2-reforco");
    expect(r.nota).toContain("SU-0049");
  });

  it("número de folhas no modelo escolhe a regra certa", () => {
    const quatro: RegraSuprema = { ...curva, id: "jcr4", folhas: [4], curvas: [{ pressao: 80, pontos: [[2000, 1600], [3600, 1300]] }] };
    const duas: RegraSuprema = { ...curva, folhas: [2] };
    const e = esquadria({ modelo: campoOk("janela de correr 4 folhas"), medida: comMedida(3000, 1300) });
    expect(avaliarSuprema(e, [duas, quatro], 80).regraId).toBe("jcr4");
  });
});

describe("regras de fábrica (catálogo Alcoa)", async () => {
  const { REGRAS_SUPREMA } = await import("../../src/data/regrasSuprema");

  it("janela de correr 2 folhas 1500 × 1200: atende com perfis simples a 80 kg/m²", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 1200) }), REGRAS_SUPREMA, 80);
    expect(r).toMatchObject({ resultado: "atende", regraId: "janela-2f-simples" });
  });

  it("janela de correr 2 folhas 1500 × 1600: só com reforço SU-0049", () => {
    const r = avaliarSuprema(esquadria({ medida: comMedida(1500, 1600) }), REGRAS_SUPREMA, 80);
    expect(r).toMatchObject({ resultado: "atende", regraId: "janela-2f-su0049" });
  });

  it("porta de correr 2 folhas 2000 × 3000: não atende nem reforçada", () => {
    const e = esquadria({ tipo: campoOk("porta_correr"), modelo: campoOk("porta de correr 2 folhas"), medida: comMedida(2000, 3000) });
    expect(avaliarSuprema(e, REGRAS_SUPREMA, 80).resultado).toBe("nao_atende");
  });

  it("maxim-ar 800 × 600: atende pelo limite da folha móvel", () => {
    const e = esquadria({ tipo: campoOk("maxim_ar"), modelo: campoOk("maxim-ar"), medida: comMedida(800, 600) });
    expect(avaliarSuprema(e, REGRAS_SUPREMA, 80).resultado).toBe("atende");
  });

  it("todas as curvas têm largura crescente", () => {
    for (const r of REGRAS_SUPREMA) for (const c of r.curvas ?? []) {
      const ls = c.pontos.map((p) => p[0]);
      expect(ls).toEqual([...ls].sort((a, b) => a - b));
    }
  });
});

describe("sugestão de nº de folhas para caber na Suprema", async () => {
  const { REGRAS_SUPREMA } = await import("../../src/data/regrasSuprema");

  it("janela 2 folhas larga demais: não atende e sugere 04 folhas, que cabe", () => {
    // 3.000 mm passa do diagrama de 2 folhas (até ~2.380); no de 4 folhas simples, 3.000 × 1.200 cabe
    const r = avaliarSuprema(esquadria({ medida: comMedida(3000, 1200) }), REGRAS_SUPREMA, 80);
    expect(r.resultado).toBe("nao_atende");
    expect(r.sugestao).toMatch(/04 folhas/);
    expect(r.sugestao).toMatch(/sem reforço|perfis simples/);
  });

  it("2 folhas que só cabe com reforço: sugere 04 folhas com perfil simples", () => {
    // 2.100 × 1.300: 2 folhas simples não (curva ~1.230), com SU-0049 sim; 4 folhas simples sim (~1.580)
    const r = avaliarSuprema(esquadria({ medida: comMedida(2100, 1300) }), REGRAS_SUPREMA, 80);
    expect(r).toMatchObject({ resultado: "atende", regraId: "janela-2f-su0049" });
    expect(r.sugestao).toMatch(/04 folhas/);
  });

  it("cabe do jeito que está, com perfil simples: sem sugestão", () => {
    expect(avaliarSuprema(esquadria({ medida: comMedida(1200, 1000) }), REGRAS_SUPREMA, 80).sugestao).toBeUndefined();
  });
});

describe("modelos especiais: não força regra que não é do modelo", async () => {
  const { REGRAS_SUPREMA } = await import("../../src/data/regrasSuprema");

  it("janela de canto: o catálogo não tem diagrama → avaliar, dizendo o porquê", () => {
    const e = esquadria({ modelo: campoOk("janela de canto de correr 4 folhas"), medida: comMedida(1300, 1200) });
    const r = avaliarSuprema(e, REGRAS_SUPREMA, 80);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toMatch(/canto/i);
  });

  it("maxim-ar com fixo inferior: limite é da folha, não do conjunto → avaliar", () => {
    const e = esquadria({ tipo: campoOk("maxim_ar"), modelo: campoOk("maxim-ar 1 folha com fixo inferior"), medida: comMedida(600, 1200) });
    const r = avaliarSuprema(e, REGRAS_SUPREMA, 80);
    expect(r.resultado).toBe("avaliar");
    expect(r.nota).toMatch(/folha/i);
  });

  it("maxim-ar simples acima de 900: não atende", () => {
    const e = esquadria({ tipo: campoOk("maxim_ar"), modelo: campoOk("maxim-ar 1 folha"), medida: comMedida(600, 1000) });
    expect(avaliarSuprema(e, REGRAS_SUPREMA, 80).resultado).toBe("nao_atende");
  });
});
