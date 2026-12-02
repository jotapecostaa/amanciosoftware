// @vitest-environment node
/**
 * Banco local (IndexedDB simulado): projetos, arquivos, páginas, itens e ajustes.
 */
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { banco } from "../../src/lib/db/banco";
import * as repo from "../../src/lib/db/repositorio";
import { guardaEnviosGemini } from "../../src/lib/analise/enviosGemini";
import { esquadria } from "./fabrica";

beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
});

describe("repositório", () => {
  it("lista projetos do mais recente para o mais antigo", async () => {
    const a = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    await new Promise((r) => setTimeout(r, 5));
    const b = await repo.criarProjeto({ cliente: "Bruno", numeroOrcamento: "101" });
    expect((await repo.listarProjetos()).map((p) => p.id)).toEqual([b.id, a.id]);
    expect(a.etapa).toBe("enviado");
  });

  it("salva arquivo e páginas e lista as páginas do projeto em ordem", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const arq = await repo.salvarArquivo(p.id, { nome: "planta.pdf", mime: "application/pdf", blob: new Blob(["%PDF"]), paginas: 2 });
    await repo.salvarPaginas(arq.id, [
      { numero: 2, imagem: new Blob(["b"]), largura: 100, altura: 200 },
      { numero: 1, imagem: new Blob(["a"]), largura: 100, altura: 200 },
    ]);
    expect((await repo.listarPaginas(p.id)).map((pg) => pg.numero)).toEqual([1, 2]);
    expect((await repo.lerProjeto(p.id))?.arquivos).toEqual([{ id: arq.id, nome: "planta.pdf", paginas: 2 }]);
  });

  it("atualizarItem muda o campo e marca como editado pela pessoa", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const item = esquadria({ projetoId: p.id });
    await repo.salvarItens(p.id, [item]);
    await repo.atualizarItem(item.id, { observacoesWVetro: "Suprema correr" });
    const [salvo] = await repo.listarItens(p.id);
    expect(salvo?.observacoesWVetro).toBe("Suprema correr");
    expect(salvo?.editadoPorPessoa).toBe(true);
  });

  it("excluirProjeto apaga arquivos, páginas, itens e progresso", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const arq = await repo.salvarArquivo(p.id, { nome: "a.pdf", mime: "application/pdf", blob: new Blob(["x"]), paginas: 1 });
    await repo.salvarPaginas(arq.id, [{ numero: 1, imagem: new Blob(["a"]), largura: 1, altura: 1 }]);
    await repo.salvarItens(p.id, [esquadria({ projetoId: p.id })]);
    await repo.gravarProgresso({ projetoId: p.id, etapa: "extracao", concluido: 1, total: 2, pendente: ["b2"] });
    const envio = { name: "files/1", uri: "u", mimeType: "application/pdf" };
    await guardaEnviosGemini.gravar(arq.id, envio);
    await guardaEnviosGemini.gravar("de-outro-projeto", envio);

    await repo.excluirProjeto(p.id);
    expect(await guardaEnviosGemini.ler(arq.id)).toBeUndefined();
    expect(await guardaEnviosGemini.ler("de-outro-projeto")).toEqual(envio);
    expect(await banco.projetos.count()).toBe(0);
    expect(await banco.arquivos.count()).toBe(0);
    expect(await banco.paginas.count()).toBe(0);
    expect(await banco.itens.count()).toBe(0);
    expect(await banco.progresso.count()).toBe(0);
  });

  it("recomeçar a análise apaga itens e progresso do projeto; arquivos, páginas e escala ficam", async () => {
    const p = await repo.criarProjeto({ cliente: "Ana", numeroOrcamento: "100" });
    const outro = await repo.criarProjeto({ cliente: "Bia", numeroOrcamento: "101" });
    const arq = await repo.salvarArquivo(p.id, { nome: "planta.pdf", mime: "application/pdf", blob: new Blob(["%PDF"]), paginas: 1 });
    await repo.salvarPaginas(arq.id, [{ numero: 1, imagem: new Blob(["a"]), largura: 100, altura: 200 }]);
    await repo.salvarEscalaPagina(`${arq.id}:1`, { mmPorPx: 10, cotaMm: 4000, origem: "manual" });
    await repo.salvarItens(p.id, [esquadria()]);
    await repo.salvarItens(outro.id, [esquadria()]);
    await repo.gravarProgresso({ projetoId: p.id, etapa: "concluido", concluido: 1, total: 1, pendente: [] });
    await repo.atualizarProjeto(p.id, { etapa: "revisao" });

    await repo.recomecarAnalise(p.id);

    expect(await repo.listarItens(p.id)).toHaveLength(0);
    expect(await repo.listarItens(outro.id)).toHaveLength(1);
    expect(await repo.lerProgresso(p.id)).toBeUndefined();
    expect((await repo.lerProjeto(p.id))?.etapa).toBe("enviado");
    expect((await repo.listarPaginas(p.id))[0]?.escala?.cotaMm).toBe(4000);
  });

  it("ajustes: lê o padrão quando não existe e o valor gravado depois", async () => {
    expect(await repo.lerAjuste("gemini.modelo", "padrao")).toBe("padrao");
    await repo.gravarAjuste("gemini.modelo", "gemini-flash");
    expect(await repo.lerAjuste("gemini.modelo", "padrao")).toBe("gemini-flash");
  });
});
