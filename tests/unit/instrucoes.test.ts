/**
 * Instruções da IA usam a tabela de medidas típicas dos Ajustes.
 */
import { describe, expect, it } from "vitest";
import { instrucaoExtracao } from "../../src/lib/analise/instrucoes";

const bloco = { id: "b", paginas: [{ arquivoId: "a", pagina: 1 }], contexto: [] };
const arquivos = [{ id: "a", nome: "p.pdf", mime: "application/pdf", blob: new Blob() }];

describe("instrucaoExtracao", () => {
  it("lista as medidas típicas recebidas, em mm", () => {
    const texto = instrucaoExtracao(arquivos, bloco, [{ tipo: "janela", ambiente: "cozinha", largura: [1000, 1200], altura: [800, 1000] }]);
    expect(texto).toContain("Janela (cozinha): 1.000–1.200 × 800–1.000 mm");
  });

  it("sem tabela, usa a de fábrica", () => {
    expect(instrucaoExtracao(arquivos, bloco)).toContain("Porta de giro: 700–900 × 2.100 mm");
  });
});
