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
  it("exporta e importa projetos, itens e bytes das imagens", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["%PDF-1"]), paginas: 1 });
    await repo.salvarPaginas(arq.id, [{ numero: 1, imagem: new Blob(["pixels"], { type: "image/webp" }), largura: 10, altura: 20 }]);
    const item = esquadria({ projetoId: p.id, imagem: { tipo: "projeto", recorte: new Blob(["recorte"], { type: "image/webp" }) } });
    await repo.salvarItens(p.id, [item]);
    await repo.gravarAjuste("gemini.chave", "segredo");

    const arquivo = await exportarBackup();
    await Promise.all(banco.tables.map((t) => t.clear()));
    expect(await importarBackup(arquivo)).toEqual({ projetos: 1 });

    const [pagina] = await repo.listarPaginas(p.id);
    expect(await pagina!.imagem.text()).toBe("pixels");
    expect(pagina!.imagem.type).toBe("image/webp");
    const [salvo] = await repo.listarItens(p.id);
    expect(await salvo!.imagem.recorte!.text()).toBe("recorte");
    expect(salvo!.codigo).toEqual(item.codigo);
  });

  it("não leva a chave do Gemini no arquivo de backup", async () => {
    await repo.gravarAjuste("gemini.chave", "segredo");
    expect(await (await exportarBackup()).text()).not.toContain("segredo");
  });

  it("recusa arquivo que não é backup do Amancio Scan", async () => {
    await expect(importarBackup(new Blob(["{}"]))).rejects.toThrow(/backup/i);
  });
});
