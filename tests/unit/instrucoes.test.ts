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

  it("lista a altura padrão de cada tipo, para usar com a escala", () => {
    const texto = instrucaoExtracao(arquivos, bloco, [{ tipo: "janela", ambiente: "quarto", largura: [1200, 1500], altura: [1000, 1200], alturaPadrao: 1200 }]);
    expect(texto).toContain("altura padrão 1.200");
  });

  it("pede a cota de referência e o vão para medir pela escala (método da régua)", () => {
    const texto = instrucaoExtracao(arquivos, bloco);
    expect(texto).toContain("medicaoPlanta");
    expect(texto).toMatch(/régua/i);
  });

  it("inclui as correções que a Amancio já fez (aprendizado)", () => {
    const texto = instrucaoExtracao(arquivos, bloco, undefined, [{ campo: "modelo", lido: "JANELA DE CORRER 02 FOLHAS", correto: "JANELA DE CANTO DE CORRER 04 FOLHAS", tipo: "janela", data: "2026-12-01" }]);
    expect(texto).toContain("CORREÇÕES QUE A AMANCIO JÁ FEZ");
    expect(texto).toContain('o certo era "JANELA DE CANTO DE CORRER 04 FOLHAS"');
  });

  it("sem tabela, usa a de fábrica", () => {
    expect(instrucaoExtracao(arquivos, bloco)).toContain("Porta de giro: 700–900 × 2.100 mm");
  });

  it("ambiente vem da planta, com todos os ambientes do código (teste real: vinha vazio quando o código se repetia)", () => {
    const texto = instrucaoExtracao(arquivos, bloco);
    expect(texto).toMatch(/AMBIENTE/);
    expect(texto).toContain("Quarto 01, Quarto 02");
    expect(texto).toContain("Expedição (2)");
  });

  it("erros vistos nos testes reais viram regra: tipo do quadro manda, peitoril, área externa, contar todos", () => {
    const texto = instrucaoExtracao(arquivos, bloco);
    expect(texto).toMatch(/tipo de abertura escrito no quadro[\s\S]{0,140}manda/i);
    expect(texto).toContain("1,50x1,00/1,10");
    expect(texto).toMatch(/peitoril/i);
    expect(texto).toMatch(/área de serviço externa, varanda/i);
    expect(texto).toMatch(/TODOS os rótulos/);
    // contagem na planta é dado do projeto (pedido da Amancio): confirmada, com trecho que diz que foi contagem
    expect(texto).toContain('"confirmado", trecho "contagem na planta: N"');
    expect(texto).not.toContain('(estimado, base "contagem na planta")');
    expect(texto).toMatch(/parede entre dois ambientes, pequeno demais[\s\S]{0,80}"estimado"/);
  });
  it("2ª leva de erros reais: madeira não vira amadeirado, preenchimento no modelo, grade da fachada, acionamento da persiana", () => {
    const texto = instrucaoExtracao(arquivos, bloco);
    expect(texto).toMatch(/amadeirad[\s\S]{0,200}só quando/i);
    expect(texto).toMatch(/MDF/);
    expect(texto).toContain("VENEZIANA");
    expect(texto).toContain("RIPADO");
    expect(texto).toContain("02 COLUNAS X 05 LINHAS");
    expect(texto).toContain("PERSIANA INTEGRADA MOTORIZADA");
  });
});
