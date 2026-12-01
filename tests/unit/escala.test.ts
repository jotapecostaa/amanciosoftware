/**
 * Medida pela escala da planta — o método da régua: uma cota conhecida
 * (ex.: parede de 4,00 m) dá a escala; a esquadria medida no desenho vira mm
 * por regra de três. A altura vem da altura padrão do tipo.
 */
import { describe, expect, it } from "vitest";
import { alturaPadraoDe, calcularEscala, comprimentoCaixaPx, distanciaPx, medirComEscala, medidaPelaEscala } from "../../src/lib/regras/escala";
import type { MedidaTipica } from "../../src/lib/regras/estimativa";

// Página de 2000 × 1000 px (paisagem). Pontos e caixas em escala 0–1000.
const pagina = { largura: 2000, altura: 1000 };

describe("distância e caixas na página", () => {
  it("segmento horizontal: usa a largura real da página", () => {
    expect(distanciaPx([500, 100], [500, 300], pagina)).toBeCloseTo(400); // 200/1000 × 2000
  });
  it("segmento vertical: usa a altura real", () => {
    expect(distanciaPx([100, 500], [300, 500], pagina)).toBeCloseTo(200);
  });
  it("caixa fina: o comprimento é o lado maior em px", () => {
    expect(comprimentoCaixaPx([495, 100, 505, 300], pagina)).toBeCloseTo(400);
    expect(comprimentoCaixaPx([100, 498, 400, 502], pagina)).toBeCloseTo(300);
  });
});

describe("regra de três", () => {
  it("cota de 4.000 mm com 400 px: 10 mm por px; 150 px viram 1.500 mm", () => {
    const escala = calcularEscala(4000, 400);
    expect(escala).toBe(10);
    expect(medirComEscala(150, escala!)).toBe(1500);
  });
  it("arredonda para 10 mm", () => {
    expect(medirComEscala(123.4, 10)).toBe(1230);
  });
  it("cota absurda ou segmento curto demais: sem escala", () => {
    expect(calcularEscala(4000, 2)).toBeNull();
    expect(calcularEscala(0, 400)).toBeNull();
  });
});

describe("medidaPelaEscala (dados da IA → medida estimada)", () => {
  const tabela: MedidaTipica[] = [{ tipo: "janela", ambiente: "quarto", largura: [1200, 1500], altura: [1000, 1200], alturaPadrao: 1200 }];
  const medicao = {
    arquivoId: "a1",
    pagina: 2,
    cota: { mm: 4000, trecho: "4,00", caixa: [495, 100, 505, 300] as [number, number, number, number] },
    vao: [490, 400, 510, 475] as [number, number, number, number], // 75/1000 × 2000 = 150 px
  };

  it("largura pela escala e altura padrão do tipo/ambiente, com a base explicada", () => {
    const c = medidaPelaEscala(medicao, pagina, "janela", "Quarto 1", tabela);
    expect(c?.valor).toEqual({ largura: 1500, altura: 1200, referencia: "vao" });
    expect(c?.status).toBe("estimado");
    expect(c?.confianca).toBe("media");
    expect(c?.base).toContain("4.000 mm");
    expect(c?.base).toContain("altura padrão");
    expect(c?.origem).toMatchObject({ arquivoId: "a1", pagina: 2, caixa: medicao.vao });
  });

  it("resultado fora do razoável (ex.: 20 m de janela): descarta", () => {
    expect(medidaPelaEscala({ ...medicao, vao: [490, 0, 510, 1000] }, pagina, "janela", "Quarto", tabela)).toBeNull();
  });

  it("sem altura padrão para o tipo: não inventa altura", () => {
    expect(medidaPelaEscala(medicao, pagina, "fachada", null, tabela)).toBeNull();
  });
});

describe("alturaPadraoDe", () => {
  it("usa a altura padrão da linha; sem ela, o meio da faixa em múltiplo de 50", () => {
    expect(alturaPadraoDe({ tipo: "janela", largura: [1, 2], altura: [1000, 1200], alturaPadrao: 1100 })).toBe(1100);
    expect(alturaPadraoDe({ tipo: "janela", largura: [1, 2], altura: [1000, 1200] })).toBe(1100);
    expect(alturaPadraoDe({ tipo: "porta_giro", largura: [1, 2], altura: [2100, 2100] })).toBe(2100);
  });
});

describe("lerCota (o que a pessoa digita na régua)", async () => {
  const { lerCota } = await import("../../src/lib/regras/escala");
  it.each([
    ["4,00", 4000],
    ["4", 4000],
    ["12,5 m", 12500],
    ["400", 4000],
    ["400 cm", 4000],
    ["4000", 4000],
    ["4.000 mm", 4000],
  ])("%s → %i mm", (texto, esperado) => expect(lerCota(texto)).toBe(esperado));
  it("texto sem número: null", () => expect(lerCota("abc")).toBeNull());
});
