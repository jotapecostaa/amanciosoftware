// @vitest-environment node
/**
 * Execução completa da análise com IA simulada: blocos, validação, retomada
 * depois do limite diário, regras e imagens.
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarAnalisadorSimulado } from "../../src/lib/analise/simulado";
import { executarAnalise } from "../../src/lib/analise/executar";
import type { EsquadriaIa } from "../../src/lib/dominio/esquemas";
import { banco } from "../../src/lib/db/banco";
import * as repo from "../../src/lib/db/repositorio";

const recortarFalso = async () => new Blob(["recorte"], { type: "image/webp" });
const semProgresso = () => {};

function itemIa(codigo: string, pagina: number, sobrescrever: Partial<EsquadriaIa> = {}): EsquadriaIa {
  const origem = { arquivoId: "ARQ", pagina, trecho: `${codigo} 120x100` };
  return {
    codigo: { valor: codigo, status: "confirmado", origem },
    ambiente: { valor: "Quarto 1", status: "confirmado", origem },
    tipo: { valor: "janela", status: "confirmado", origem },
    modelo: { valor: "correr 2 folhas", status: "confirmado", origem },
    material: { valor: "aluminio", status: "confirmado", origem },
    quantidade: { valor: 1, status: "confirmado", origem },
    medida: { valor: { largura: 1200, altura: 1000, referencia: "vao" }, status: "confirmado", origem },
    vidro: { valor: "incolor", status: "confirmado", origem },
    acabamento: { valor: "branco", status: "confirmado", origem },
    persiana: { valor: null, status: "conferir", base: "Não informado no projeto" },
    imagem: { tipo: "projeto", origem: { arquivoId: "ARQ", pagina } },
    observacoesWVetro: "",
    ...sobrescrever,
  };
}

/** Projeto com 1 arquivo de N páginas (3 por padrão); os itens apontam para o id real do arquivo. */
async function projetoComPaginas(total = 3) {
  const p = await repo.criarProjeto({ cliente: "Teste", numeroOrcamento: "1" });
  const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["%PDF"]), paginas: total });
  await repo.salvarPaginas(arq.id, Array.from({ length: total }, (_, i) => i + 1).map((numero) => ({ numero, imagem: new Blob([`p${numero}`]), largura: 100, altura: 100 })));
  const comArquivo = (e: EsquadriaIa): EsquadriaIa => JSON.parse(JSON.stringify(e).replaceAll('"ARQ"', `"${arq.id}"`));
  return { projetoId: p.id, comArquivo };
}

beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
});

describe("executarAnalise", () => {
  it("medida sem cota, com cota de referência e vão na planta: mede pela escala e usa a altura padrão", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(); // páginas de 100 × 100 px
    const pelaEscala = itemIa("J09", 2, {
      medida: { valor: { largura: 1400, altura: 1100, referencia: "vao" }, status: "estimado", base: "escala da planta", confianca: "media" },
      // cota "4,00" com 40 px (400/1000 da página) → 100 mm/px; vão com 15 px → 1.500 mm
      medicaoPlanta: { arquivoId: "ARQ", pagina: 2, cota: { mm: 4000, trecho: "4,00", caixa: [500, 100, 505, 500] }, vao: [480, 600, 490, 750] },
    });
    await executarAnalise(projetoId, criarAnalisadorSimulado([comArquivo(pelaEscala)]), semProgresso, { recortar: recortarFalso });

    const [e] = await repo.listarItens(projetoId);
    expect(e?.medida.valor).toEqual({ largura: 1500, altura: 1200, referencia: "vao" }); // altura padrão de janela de quarto
    expect(e?.medida.status).toBe("estimado");
    expect(e?.medida.base).toContain("escala");
    // A escala fica salva na página, para a régua manual da revisão.
    const pagina = (await repo.listarPaginas(projetoId)).find((p) => p.numero === 2);
    expect(pagina?.escala).toMatchObject({ mmPorPx: 100, cotaMm: 4000, origem: "ia" });
  });

  it("medida confirmada no projeto não é trocada pela escala", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const confirmado = itemIa("J10", 2, {
      medicaoPlanta: { arquivoId: "ARQ", pagina: 2, cota: { mm: 4000, caixa: [500, 100, 505, 500] }, vao: [480, 600, 490, 750] },
    });
    await executarAnalise(projetoId, criarAnalisadorSimulado([comArquivo(confirmado)]), semProgresso, { recortar: recortarFalso });
    const [e] = await repo.listarItens(projetoId);
    expect(e?.medida.valor).toMatchObject({ largura: 1200, altura: 1000 });
    expect(e?.medida.status).toBe("confirmado");
  });

  it("salva os itens válidos com Suprema avaliada, imagem recortada e projeto em revisão", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const ia = criarAnalisadorSimulado([itemIa("J01", 1), itemIa("J02", 2), itemIa("J03", 3)].map(comArquivo));

    expect(await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso })).toBe("concluido");

    const itens = await repo.listarItens(projetoId);
    expect(itens.map((e) => e.codigo.valor).sort()).toEqual(["J01", "J02", "J03"]);
    for (const e of itens) {
      expect(e.incluido).toBe(true);
      expect(e.suprema.nota).not.toBe("Ainda não avaliada");
      expect(e.imagem.tipo).toBe("projeto");
      expect(e.imagem.origem?.caixa).toHaveLength(4);
      expect(await e.imagem.recorte?.text()).toBe("recorte");
    }
    expect((await repo.lerProjeto(projetoId))?.etapa).toBe("revisao");
  });

  it("'confirmado' sem origem vindo da IA é salvo como 'conferir'", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const semOrigem = itemIa("J01", 1, { medida: { valor: { largura: 1200, altura: 1000, referencia: "vao" }, status: "confirmado" } });
    await executarAnalise(projetoId, criarAnalisadorSimulado([comArquivo(semOrigem)]), semProgresso, { recortar: recortarFalso });
    const [e] = await repo.listarItens(projetoId);
    expect(e?.medida.status).toBe("conferir");
  });

  it("resposta inválida duas vezes num bloco: aviso 'conferir' para aquelas páginas, resto intacto", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const ia = criarAnalisadorSimulado([itemIa("J01", 1), itemIa("J02", 2)].map(comArquivo), { paginaComRespostaInvalida: 1 });

    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 });

    const itens = await repo.listarItens(projetoId);
    const aviso = itens.find((e) => e.codigo.valor === null);
    expect(aviso?.codigo.status).toBe("conferir");
    expect(aviso?.codigo.base).toMatch(/página 1/i);
    expect(itens.some((e) => e.codigo.valor === "J02")).toBe(true);
  });

  it("lê até 3 blocos ao mesmo tempo (mais rápido), sem perder nenhum", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(5);
    const base = criarAnalisadorSimulado([1, 2, 3, 4, 5].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    const noAr = { extrair: 0, localizar: 0 };
    const pico = { extrair: 0, localizar: 0 };
    const contando =
      <A extends unknown[]>(nome: keyof typeof noAr, fn: (...a: A) => Promise<unknown>) =>
      async (...a: A) => {
        pico[nome] = Math.max(pico[nome], ++noAr[nome]);
        await new Promise((r) => setTimeout(r, 20));
        try {
          return await fn(...a);
        } finally {
          noAr[nome]--;
        }
      };
    const ia = { ...base, extrair: contando("extrair", base.extrair), localizar: contando("localizar", base.localizar) };

    expect(await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 })).toBe("concluido");
    expect(pico.extrair).toBe(3);
    expect((await repo.listarItens(projetoId)).map((e) => e.codigo.valor).sort()).toEqual(["J01", "J02", "J03", "J04", "J05"]);
    expect(await repo.lerProgresso(projetoId)).toMatchObject({ etapa: "concluido" });
  });

  it("recorte junta até 5 páginas por consulta (economiza a cota): 7 páginas com desenho = 2 consultas", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(7);
    const ia = criarAnalisadorSimulado([1, 2, 3, 4, 5, 6, 7].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso });
    expect(ia.chamadas.localizar).toBe(2);
    const itens = await repo.listarItens(projetoId);
    expect(itens).toHaveLength(7);
    for (const e of itens) expect(e.imagem).toMatchObject({ tipo: "projeto", origem: { pagina: Number(e.codigo.valor!.slice(1)) } });
    expect(itens.every((e) => e.imagem.recorte)).toBe(true);
  });

  it("limite diário: para, guarda o que já leu e continua do bloco pendente na próxima vez", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const itens = [itemIa("J01", 1), itemIa("J02", 2), itemIa("J03", 3)].map(comArquivo);

    const primeira = criarAnalisadorSimulado(itens, { falharComLimiteDiarioApos: 1 });
    expect(await executarAnalise(projetoId, primeira, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 })).toBe("limite_diario");
    expect((await repo.listarItens(projetoId)).map((e) => e.codigo.valor)).toEqual(["J01"]);

    const segunda = criarAnalisadorSimulado(itens);
    expect(await executarAnalise(projetoId, segunda, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 })).toBe("concluido");
    expect((await repo.listarItens(projetoId)).map((e) => e.codigo.valor).sort()).toEqual(["J01", "J02", "J03"]);
    expect(segunda.chamadas.mapear).toBe(0); // o mapa da primeira vez foi reaproveitado
  });

  it("esquadria de outro material entra fora da relação (visível na revisão)", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const madeira = itemIa("P02", 2, { material: { valor: "outro", status: "confirmado", origem: { arquivoId: "ARQ", pagina: 2, trecho: "Madeira" } } });
    await executarAnalise(projetoId, criarAnalisadorSimulado([comArquivo(madeira)]), semProgresso, { recortar: recortarFalso });
    const [e] = await repo.listarItens(projetoId);
    expect(e?.incluido).toBe(false);
  });

  it("sem caixa achada na página, a imagem vira ilustrativa", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const ia = criarAnalisadorSimulado([comArquivo(itemIa("J01", 1))], { caixas: {} });
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso });
    const [e] = await repo.listarItens(projetoId);
    expect(e?.imagem.tipo).toBe("ilustrativa");
  });

  it("projeto já concluído: não roda de novo (não duplica itens nem gasta cota)", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas();
    const itens = [itemIa("J01", 1)].map(comArquivo);
    await executarAnalise(projetoId, criarAnalisadorSimulado(itens), semProgresso, { recortar: recortarFalso });
    const segunda = criarAnalisadorSimulado(itens);
    expect(await executarAnalise(projetoId, segunda, semProgresso, { recortar: recortarFalso })).toBe("concluido");
    expect(segunda.chamadas.extrair).toBe(0);
    expect(await repo.listarItens(projetoId)).toHaveLength(1);
  });

  it("mapa da IA esqueceu uma página: ela é lida mesmo assim (nenhuma página fica de fora)", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(3);
    const base = criarAnalisadorSimulado([1, 2, 3].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    const ia = { ...base, mapear: async (e: Parameters<typeof base.mapear>[0]) => ({ paginas: ((await base.mapear(e)) as { paginas: unknown[] }).paginas.slice(0, 2) }) };
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 });
    expect((await repo.listarItens(projetoId)).map((e) => e.codigo.valor).sort()).toEqual(["J01", "J02", "J03"]);
  });

  it("mapa vazio ou com página que não existe: lê todas as páginas reais e ignora a inventada", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(3);
    const base = criarAnalisadorSimulado([1, 2, 3].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    const lidas: number[] = [];
    const ia = {
      ...base,
      mapear: async () => ({ paginas: [{ arquivoId: "inventado", pagina: 9, tipo: "planta", temEsquadria: true }] }),
      extrair: async (...a: Parameters<typeof base.extrair>) => {
        lidas.push(...a[1].paginas.map((p) => p.pagina));
        return base.extrair(...a);
      },
    };
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 });
    expect(lidas.sort()).toEqual([1, 2, 3]);
    expect(await repo.listarItens(projetoId)).toHaveLength(3);
  });

  it("cancelada (projeto excluído no meio): para de consultar e não grava mais nada", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(3);
    const base = criarAnalisadorSimulado([1, 2, 3].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    const ia = { ...base, extrair: async (...a: Parameters<typeof base.extrair>) => (await new Promise((r) => setTimeout(r, 30)), base.extrair(...a)) };
    const controle = new AbortController();
    const rodando = executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1, sinal: controle.signal });
    await new Promise((r) => setTimeout(r, 10));
    controle.abort();
    await repo.excluirProjeto(projetoId);
    await expect(rodando).rejects.toMatchObject({ name: "AbortError" });
    expect(base.chamadas.extrair).toBeLessThanOrEqual(3); // as que já estavam no ar
    expect(await banco.itens.count()).toBe(0);
    expect(await banco.progresso.count()).toBe(0);
  });

  it("lê em partes de até 10 páginas (com 4 a leitura piorou)", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(12);
    const ia = criarAnalisadorSimulado([1, 5, 12].map((n) => comArquivo(itemIa(`J${n}`, n))));
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso });
    expect(ia.chamadas.extrair).toBe(2); // 10 + 2
  });

  it("mapa com o id do arquivo escrito errado (projeto de um arquivo): vale pela página, o quadro não se perde", async () => {
    const { projetoId, comArquivo } = await projetoComPaginas(3);
    const base = criarAnalisadorSimulado([1, 3].map((n) => comArquivo(itemIa(`J0${n}`, n))));
    const contextos: number[][] = [];
    const ia = {
      ...base,
      mapear: async () => ({
        paginas: [
          { arquivoId: "a.pdf", pagina: 1, tipo: "planta", temEsquadria: true },
          { arquivoId: "a.pdf", pagina: 2, tipo: "quadro", temEsquadria: true },
          { arquivoId: "a.pdf", pagina: 3, tipo: "planta", temEsquadria: true },
        ],
      }),
      extrair: async (...a: Parameters<typeof base.extrair>) => {
        contextos.push(a[1].contexto.map((p) => p.pagina));
        return base.extrair(...a);
      },
    };
    await executarAnalise(projetoId, ia, semProgresso, { recortar: recortarFalso, tamanhoBloco: 1 });
    expect(contextos.filter((c) => c.includes(2))).toHaveLength(2); // as plantas leem com o quadro (pág. 2) de consulta
  });
});
