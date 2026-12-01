/**
 * Exportações para o W.Vetro: linha para copiar e planilha CSV (Excel pt-BR).
 */
import { describe, expect, it } from "vitest";
import { gerarCsv, nomeArquivoCsv, textoParaWVetro } from "../../src/lib/relacao/exportar";
import type { Projeto } from "../../src/lib/dominio/tipos";
import { campoOk, comMedida, esquadria } from "./fabrica";

const projeto: Projeto = { id: "p", cliente: "Cliente Teste", numeroOrcamento: "2026-001", criadoEm: "2026-11-30T12:00:00Z", etapa: "revisao", arquivos: [] };
const j01 = esquadria({ codigo: campoOk("J01"), quantidade: campoOk(2), observacoesWVetro: 'Correr; 2 folhas "Suprema"' });

describe("textoParaWVetro", () => {
  it("monta a linha com código, modelo, medida em mm crus, quantidade e especificações", () => {
    expect(textoParaWVetro(j01)).toBe(
      "J01 · JANELA DE CORRER 02 FOLHAS · 1200 x 1000 mm (vão) · 2 un. · Quarto 1 · Vidro: incolor 4 mm · Acabamento: branco · Persiana: não",
    );
  });

  it("avisa quando a medida é estimada", () => {
    expect(textoParaWVetro(esquadria({ medida: comMedida(600, 600, "estimado") }))).toContain("600 x 600 mm (vão, estimada: conferir)");
  });
});

describe("gerarCsv", () => {
  it("planilha com ponto e vírgula, BOM para o Excel, só itens da relação e texto com aspas protegido", () => {
    const csv = gerarCsv(projeto, [j01, esquadria({ codigo: campoOk("P02"), incluido: false })]);
    expect(csv.startsWith("﻿")).toBe(true);
    const linhas = csv.slice(1).trim().split("\r\n");
    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toBe("Código;Ambiente;Tipo;Modelo;Qtd;Largura (mm);Altura (mm);Medida de;Situação da medida;Vidro;Acabamento;Persiana;Suprema;Observações W.Vetro");
    expect(linhas[1]).toBe('J01;Quarto 1;Janela;JANELA DE CORRER 02 FOLHAS;2;1200;1000;vão;confirmada;incolor 4 mm;branco;não;Avaliar;"Correr; 2 folhas ""Suprema"""');
  });

  it("texto que começa com = + - @ não vira fórmula no Excel (vai como texto)", () => {
    const csv = gerarCsv(projeto, [esquadria({ ambiente: campoOk("-Quarto"), observacoesWVetro: "=HYPERLINK(1)" })]);
    const linha = csv.split("\r\n")[1]!;
    expect(linha).toContain(";'-Quarto;");
    expect(linha.endsWith(";'=HYPERLINK(1)")).toBe(true);
    expect(linha).not.toMatch(/;[=+\-@]/);
  });

  it("nome do arquivo segue o da relação", () => {
    expect(nomeArquivoCsv(projeto)).toBe("relacao-2026-001-cliente-teste.csv");
  });
});
