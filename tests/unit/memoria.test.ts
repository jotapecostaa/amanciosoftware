/**
 * Memória do Deca: hábitos gerais e notas de um projeto, e como entram na leitura dos PDFs.
 */
import { describe, expect, it } from "vitest";
import { instrucaoExtracao } from "../../src/lib/analise/instrucoes";
import { acrescentarMemoria, chaveConversa, dataCurta, memoriasQueValem, novaMemoria, semOProjeto, textoDasMemorias } from "../../src/lib/memoria";

describe("memória", () => {
  it("não repete o mesmo texto na mesma escala (ignora maiúsculas e acentos)", () => {
    let lista = acrescentarMemoria([], novaMemoria("Janela de banheiro é maxim-ar", null));
    lista = acrescentarMemoria(lista, novaMemoria("janela de BANHEIRO é maxim-ar ", null));
    expect(lista).toHaveLength(1);
    lista = acrescentarMemoria(lista, novaMemoria("Janela de banheiro é maxim-ar", "p1"));
    expect(lista).toHaveLength(2);
  });

  it("notas de projeto não empurram para fora os hábitos gerais (limite por escala)", () => {
    let lista = acrescentarMemoria([], novaMemoria("hábito antigo", null));
    for (let i = 0; i < 120; i++) lista = acrescentarMemoria(lista, novaMemoria(`nota ${i}`, "p1"));
    expect(lista.some((m) => m.texto === "hábito antigo")).toBe(true);
    expect(lista.filter((m) => m.projetoId === "p1")).toHaveLength(100);
  });

  it("projeto excluído: as notas dele saem, as gerais e as de outros ficam", () => {
    const lista = [novaMemoria("geral", null), novaMemoria("do p1", "p1"), novaMemoria("do p2", "p2")];
    expect(semOProjeto(lista, "p1").map((m) => m.texto)).toEqual(["geral", "do p2"]);
  });

  it("cada projeto tem a sua conversa com o Deca; sem projeto aberto, a conversa geral", () => {
    expect(chaveConversa(null)).toBe("deca.conversa");
    expect(chaveConversa("p1")).toBe("deca.conversa.p1");
  });

  it("data mostrada sem pular para o dia anterior no fuso de Joinville", () => {
    expect(dataCurta("2026-12-01")).toBe("01/12/2026");
  });

  it("num projeto valem as gerais e as dele, nunca as de outro projeto", () => {
    const lista = [novaMemoria("geral", null), novaMemoria("do p1", "p1"), novaMemoria("do p2", "p2")];
    expect(memoriasQueValem(lista, "p1").map((m) => m.texto)).toEqual(["geral", "do p1"]);
    expect(memoriasQueValem(lista, null).map((m) => m.texto)).toEqual(["geral"]);
  });

  it("entra na leitura dos PDFs como referência: o projeto sempre vence", () => {
    const texto = textoDasMemorias([novaMemoria("Janela de banheiro é maxim-ar", null), novaMemoria("Vidro laminado em tudo", "p1")]);
    expect(texto).toContain("Cada projeto é um projeto");
    expect(texto).toContain("Hábitos da Amancio:\n   - Janela de banheiro é maxim-ar");
    expect(texto).toContain("Notas sobre ESTE projeto:\n   - Vidro laminado em tudo");
    expect(textoDasMemorias([])).toBe("");

    const bloco = { id: "b", paginas: [{ arquivoId: "a", pagina: 1 }], contexto: [] };
    const arquivos = [{ id: "a", nome: "p.pdf", mime: "application/pdf", blob: new Blob() }];
    expect(instrucaoExtracao(arquivos, bloco, undefined, [], [novaMemoria("Janela de banheiro é maxim-ar", null)])).toContain("Janela de banheiro é maxim-ar");
  });
});
