// @vitest-environment node
/**
 * Relação em PDF: gera de verdade (react-pdf) e lê o texto de volta (pdfjs).
 */
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { gerarRelacaoPdf } from "../../src/lib/relacao/gerar";
import { nomeArquivoRelacao } from "../../src/lib/relacao/nomes";
import { registrarFontes } from "../../src/lib/relacao/fontes";
import type { Projeto } from "../../src/lib/dominio/tipos";
import { campoOk, comMedida, esquadria } from "./fabrica";

registrarFontes({
  regular: "node_modules/@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff",
  semibold: "node_modules/@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff",
});

const projeto: Projeto = { id: "p1", cliente: "Cliente Teste", numeroOrcamento: "2026-001", criadoEm: "2026-11-30T12:00:00Z", etapa: "revisao", arquivos: [] };

async function textoDoPdf(blob: Blob): Promise<string> {
  const doc = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  let texto = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const conteudo = await (await doc.getPage(i)).getTextContent();
    texto += conteudo.items.map((it) => ("str" in it ? it.str : "")).join(" ") + "\n";
  }
  return texto.replace(/\s+/g, " ");
}

describe("gerarRelacaoPdf", () => {
  it("tem cliente, orçamento, os itens da relação e o aviso de conferência; deixa de fora os excluídos", async () => {
    const itens = [
      esquadria({ codigo: campoOk("J01") }),
      esquadria({ codigo: campoOk("J02"), medida: comMedida(600, 600, "estimado") }),
      esquadria({ codigo: campoOk("P01"), tipo: campoOk("porta_correr") }),
      esquadria({ codigo: campoOk("P02"), incluido: false }),
    ];
    const texto = await textoDoPdf(await gerarRelacaoPdf(projeto, itens, new Map(), "public/marca/logo-amancio.png"));

    for (const t of ["J01", "J02", "P01", "Cliente Teste", "2026-001", "1.200 × 1.000 mm"]) expect(texto).toContain(t);
    expect(texto).not.toContain("P02");
    expect(texto).toContain("Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação.");
    // selo legível sem cor
    expect(texto).toMatch(/estimado/i);
  }, 30_000);

  it("mostra a cor da esquadria e se a persiana é motorizada ou manual", async () => {
    const itens = [
      esquadria({ codigo: campoOk("J01"), acabamento: campoOk("Preto fosco"), persiana: campoOk<"sim" | "nao">("sim"), modelo: campoOk("JANELA DE CORRER 02 FOLHAS | PERSIANA INTEGRADA MOTORIZADA") }),
      esquadria({ codigo: campoOk("J02"), persiana: campoOk<"sim" | "nao">("sim"), observacoesWVetro: "persiana com acionamento manual por fita" }),
    ];
    const texto = await textoDoPdf(await gerarRelacaoPdf(projeto, itens, new Map(), "public/marca/logo-amancio.png"));
    expect(texto).toContain("COR");
    expect(texto).toContain("Preto fosco");
    expect(texto).toMatch(/Sim motorizada/);
    expect(texto).toMatch(/Sim manual/);
  }, 30_000);

  it("nome do arquivo com nº do orçamento e cliente sem acento", () => {
    expect(nomeArquivoRelacao({ ...projeto, cliente: "José & Filhos Ltda." })).toBe("relacao-2026-001-jose-filhos-ltda.pdf");
    expect(nomeArquivoRelacao({ ...projeto, numeroOrcamento: "" })).toBe("relacao-cliente-teste.pdf");
  });
});
