/**
 * Desenho do modelo no estilo do W.Vetro: quadro, vidro, "F" nos fixos, setas nas
 * folhas de correr, V no maxim-ar e cotas L × A.
 */
import { describe, expect, it } from "vitest";
import { lerComposicao } from "../../src/lib/desenho/composicao";
import { desenharEsquadria } from "../../src/lib/desenho/desenho";

const conta = (svg: string, marca: string) => svg.split(marca).length - 1;
const desenho = (tipo: Parameters<typeof lerComposicao>[0], modelo: string, medida = { largura: 2000, altura: 1200 }) =>
  desenharEsquadria(lerComposicao(tipo, modelo, false), medida);

describe("desenharEsquadria", () => {
  it("é um SVG com as cotas da medida", () => {
    const svg = desenho("janela", "JANELA DE CORRER 02 FOLHAS");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("2.000");
    expect(svg).toContain("1.200");
  });

  it("correr 2 folhas: 2 setas, nenhum F", () => {
    const svg = desenho("janela", "JANELA DE CORRER 02 FOLHAS");
    expect(conta(svg, 'data-parte="seta"')).toBe(2);
    expect(conta(svg, 'data-parte="fixo"')).toBe(0);
  });

  it("porta de correr 04 folhas com 2 fixas: F ← → F", () => {
    const svg = desenho("porta_correr", "PORTA DE CORRER 04 FOLHAS | 02 FIXAS LATERAIS", { largura: 3000, altura: 2100 });
    expect(conta(svg, 'data-parte="fixo"')).toBe(2);
    expect(conta(svg, 'data-parte="seta"')).toBe(2);
  });

  it("bandeira fixa em 4 módulos sobre porta de 4 folhas", () => {
    const svg = desenho("porta_correr", "PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA", { largura: 3000, altura: 2600 });
    expect(conta(svg, 'data-parte="fixo"')).toBe(4);
  });

  it("maxim-ar com fixo inferior: um V e um F", () => {
    const svg = desenho("maxim_ar", "MAXIM-AR 01 FOLHA | FIXO INFERIOR", { largura: 600, altura: 1200 });
    expect(conta(svg, 'data-parte="maxim"')).toBe(1);
    expect(conta(svg, 'data-parte="fixo"')).toBe(1);
  });

  it("janela de canto marca o canto", () => {
    expect(desenho("janela", "JANELA DE CANTO DE CORRER 04 FOLHAS")).toContain('data-parte="canto"');
  });

  it("sem medida: desenha na proporção típica, sem cotas inventadas", () => {
    const svg = desenharEsquadria(lerComposicao("janela", "JANELA DE CORRER 02 FOLHAS", false), null);
    expect(svg).not.toContain('data-parte="cota"');
  });
});

describe("desenho sem cotas (PDF)", () => {
  it("comCotas false: sem cotas mesmo com medida", () => {
    const svg = desenharEsquadria(lerComposicao("janela", "JANELA DE CORRER 02 FOLHAS", false), { largura: 1200, altura: 1000 }, false);
    expect(svg).not.toContain('data-parte="cota"');
  });
});

type P = { x: number; y: number };

describe("desenho: correções dos testes reais", () => {
  const pontos = (svg: string, parte: string) =>
    [...(new RegExp(`data-parte="${parte}" d="([^"]+)"`).exec(svg)?.[1] ?? "").matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

  it("maxim-ar: o V pontilhado sai dos cantos de cima e encontra-se embaixo, no meio", () => {
    const [a, meio, b] = pontos(desenho("maxim_ar", "MAXIM-AR 01 FOLHA", { largura: 800, altura: 600 }), "maxim") as [P, P, P];
    expect(meio.y).toBeGreaterThan(a.y);
    expect(meio.y).toBeGreaterThan(b.y);
    expect(a.y).toBe(b.y);
  });

  it("veneziana, ripado e chapa não saem como vidro", () => {
    expect(desenho("porta_giro", "PORTA DE GIRO 01 FOLHA | VENEZIANA")).toContain('data-preenchimento="veneziana"');
    const ripado = desenho("porta_giro", "PORTA PIVOTANTE 01 FOLHA | RIPADO", { largura: 1200, altura: 2400 });
    expect(ripado).toContain('data-preenchimento="ripado"');
    expect(ripado).not.toContain('data-preenchimento="vidro"');
    expect(desenho("porta_giro", "PORTA DE GIRO 01 FOLHA | CHAPA")).toContain('data-preenchimento="chapa"');
  });

  it("fachada pele de vidro sem nº de módulos: grade pela medida (1.800 × 5.250 = 2 × 5), toda fixa", () => {
    const svg = desenho("fachada", "FACHADA PELE DE VIDRO / QUADRICULADO", { largura: 1800, altura: 5250 });
    expect(conta(svg, 'data-parte="fixo"')).toBe(10);
    expect(conta(svg, 'data-parte="maxim"')).toBe(0);
  });

  it("fachada com módulos maxim-ar escritos: grade 2 × 5 com 2 maxim-ar", () => {
    const svg = desenho("fachada", "FACHADA PELE DE VIDRO | 02 COLUNAS X 05 LINHAS | 02 MÓDULOS MAXIM-AR", { largura: 1800, altura: 5250 });
    expect(conta(svg, 'data-parte="fixo"')).toBe(8);
    expect(conta(svg, 'data-parte="maxim"')).toBe(2);
  });
});
