// @vitest-environment node
/**
 * Backup em arquivo: exportar, limpar e importar devolve tudo igual (inclusive imagens).
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { banco } from "../../src/lib/db/banco";
import { exportarBackup, importarBackup } from "../../src/lib/db/backup";
import * as repo from "../../src/lib/db/repositorio";
import { esquadria } from "./fabrica";

beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
});

describe("backup", () => {
  /** Refaz a imagem da página a partir do arquivo original (no app, o pdfjs; aqui, falso). */
  const refazerFalso = async (arq: { id: string; paginas: number }) =>
    new Map(Array.from({ length: arq.paginas }, (_, i) => [i + 1, new Blob([`refeita ${i + 1}`], { type: "image/webp" })]));

  it("exporta e importa projetos, itens, arquivo original e recortes", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["%PDF-1"]), paginas: 1 });
    await repo.salvarPaginas(arq.id, [{ numero: 1, imagem: new Blob(["pixels"], { type: "image/webp" }), largura: 10, altura: 20 }]);
    await repo.salvarEscalaPagina(`${arq.id}:1`, { mmPorPx: 50, cotaMm: 4000, origem: "manual" });
    const item = esquadria({ projetoId: p.id, imagem: { tipo: "projeto", recorte: new Blob(["recorte"], { type: "image/webp" }) } });
    await repo.salvarItens(p.id, [item]);
    await repo.gravarAjuste("gemini.chave", "segredo");

    const arquivo = await exportarBackup();
    await Promise.all(banco.tables.map((t) => t.clear()));
    expect(await importarBackup(arquivo, refazerFalso)).toEqual({ projetos: 1 });

    const [pagina] = await repo.listarPaginas(p.id);
    expect(await pagina!.imagem.text()).toBe("refeita 1");
    expect(pagina).toMatchObject({ largura: 10, altura: 20, escala: { mmPorPx: 50, origem: "manual" } });
    expect(await (await repo.listarArquivos(p.id))[0]!.blob.text()).toBe("%PDF-1");
    const [salvo] = await repo.listarItens(p.id);
    expect(await salvo!.imagem.recorte!.text()).toBe("recorte");
    expect(salvo!.codigo).toEqual(item.codigo);
  });

  it("a imagem das páginas não vai no arquivo (dá para refazer do PDF): backup bem menor", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "" });
    const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["%PDF-1"]), paginas: 1 });
    await repo.salvarPaginas(arq.id, [{ numero: 1, imagem: new Blob(["PAGINA-GRANDE"]), largura: 10, altura: 20 }]);
    const texto = await (await exportarBackup()).text();
    expect(texto).not.toContain(btoa("PAGINA-GRANDE"));
    expect(texto).toContain(btoa("%PDF-1"));
  });

  it("backup antigo (com a imagem das páginas) continua importando sem refazer", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "" });
    const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["%PDF-1"]), paginas: 1 });
    const antigo = {
      assinatura: "amancio-scan-backup",
      versao: 1,
      tabelas: {
        projetos: await banco.projetos.toArray(),
        arquivos: [{ ...arq, blob: { __blob: btoa("%PDF-1"), tipo: "" } }],
        paginas: [{ id: `${arq.id}:1`, arquivoId: arq.id, numero: 1, imagem: { __blob: btoa("pixels"), tipo: "image/webp" }, largura: 10, altura: 20 }],
      },
    };
    await Promise.all(banco.tables.map((t) => t.clear()));
    const nada = async () => {
      throw new Error("não devia refazer");
    };
    await importarBackup(new Blob([JSON.stringify(antigo)]), nada);
    expect(await (await repo.listarPaginas(p.id))[0]!.imagem.text()).toBe("pixels");
  });

  it("não leva as chaves (Gemini, Groq) nem os PDFs anotados como enviados (só valem nesta chave)", async () => {
    await repo.gravarAjuste("gemini.chave", "segredo");
    await repo.gravarAjuste("groq.chave", "gsk_segredo");
    await repo.gravarAjuste("gemini.envios", { a1: { name: "files/enviado", uri: "u", mimeType: "application/pdf" } });
    const texto = await (await exportarBackup()).text();
    expect(texto).not.toContain("segredo");
    expect(texto).not.toContain("files/enviado");
  });

  it("recusa arquivo que não é backup do Amancio Scan", async () => {
    await expect(importarBackup(new Blob(["{}"]))).rejects.toThrow(/backup/i);
  });
});
