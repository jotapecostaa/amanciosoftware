/**
 * Cruzamento entre ocorrências do mesmo código (ex.: planta × quadro de esquadrias).
 */
import { describe, expect, it } from "vitest";
import { cruzar, mesclarRepetidos } from "../../src/lib/regras/cruzamento";
import { campoOk, esquadria } from "./fabrica";
import type { Medida } from "../../src/lib/dominio/tipos";

const medida = (l: number, a: number, pagina: number) =>
  campoOk<Medida>({ largura: l, altura: a, referencia: "vao" }, pagina);

describe("cruzar", () => {
  it("mesmo código com medidas diferentes: as duas viram 'conferir' citando as páginas", () => {
    const [a, b] = cruzar([
      esquadria({ medida: medida(1200, 1000, 2) }),
      esquadria({ codigo: campoOk(" j01 "), medida: medida(1500, 1000, 5) }),
    ]);
    for (const e of [a!, b!]) {
      expect(e.medida.status).toBe("conferir");
      expect(e.medida.base).toBe("Código repetido com medidas diferentes (págs. 2 e 5)");
    }
  });

  it("mesmo código e mesma medida: não muda nada", () => {
    const itens = [esquadria({ medida: medida(1200, 1000, 2) }), esquadria({ medida: medida(1200, 1000, 5) })];
    expect(cruzar(itens)).toEqual(itens);
  });

  it("códigos diferentes: não muda nada", () => {
    const itens = [esquadria(), esquadria({ codigo: campoOk("J02"), medida: medida(600, 600, 3) })];
    expect(cruzar(itens)).toEqual(itens);
  });
});

describe("mesclarRepetidos", () => {
  it("mesmo código e mesma medida vindos de blocos diferentes viram um item só", () => {
    const fraco = esquadria({ medida: medida(1200, 1000, 2), vidro: { valor: null, status: "conferir", base: "?" } });
    const forte = esquadria({ medida: medida(1200, 1000, 5) });
    const r = mesclarRepetidos([fraco, forte]);
    expect(r).toHaveLength(1);
    // fica o item com mais dados confirmados
    expect(r[0]!.id).toBe(forte.id);
  });

  it("mesmo código com medidas diferentes: mantém os dois (o cruzar marca para conferir)", () => {
    expect(mesclarRepetidos([esquadria({ medida: medida(1200, 1000, 2) }), esquadria({ medida: medida(1500, 1000, 5) })])).toHaveLength(2);
  });

  it("mesmo código em partes diferentes do projeto: junta os ambientes das duas (térreo e superior)", () => {
    const terreo = esquadria({ ambiente: campoOk("Sala, Cozinha"), medida: medida(1200, 1000, 1) });
    const superior = esquadria({ ambiente: campoOk("Quarto 01, Sala"), medida: medida(1200, 1000, 12) });
    const [r] = mesclarRepetidos([terreo, superior]);
    expect(r!.ambiente.valor).toBe("Sala, Cozinha, Quarto 01");
  });

  const contada = (n: number, pagina: number, ambiente: string) =>
    esquadria({
      codigo: campoOk("J01", pagina),
      ambiente: campoOk(ambiente, pagina),
      quantidade: { valor: n, status: "confirmado", origem: { arquivoId: "a1", pagina, trecho: `contagem na planta: ${n}` } },
      medida: medida(1200, 1000, pagina),
    });

  it("sem quadro: soma a contagem de plantas de páginas diferentes e continua confirmada", () => {
    const [r] = mesclarRepetidos([contada(2, 1, "Quarto 01, Quarto 02"), contada(1, 12, "Suíte")]);
    expect(r!.quantidade).toMatchObject({ valor: 3, status: "confirmado", origem: { pagina: 1, trecho: "contagem nas plantas: 2 + 1 (págs. 1 e 12)" } });
  });

  it("com quadro: a quantidade do quadro manda, mesmo se o item que ficou é o da planta", () => {
    const doQuadro = esquadria({ quantidade: campoOk(4, 3), medida: medida(1200, 1000, 3), vidro: { valor: null, status: "conferir", base: "?" } });
    const [r] = mesclarRepetidos([contada(2, 1, "Sala"), doQuadro]);
    expect(r!.quantidade).toEqual(doQuadro.quantidade);
  });

  it("mesma página ou mesmos ambientes (a IA viu a mesma planta duas vezes): não soma", () => {
    expect(mesclarRepetidos([contada(2, 1, "Sala"), contada(2, 1, "Sala")])[0]!.quantidade.valor).toBe(2);
    expect(mesclarRepetidos([contada(2, 1, "Sala"), contada(2, 5, "Sala")])[0]!.quantidade.valor).toBe(2);
  });

  it("itens sem código nunca são mesclados", () => {
    const semCodigo = () => esquadria({ codigo: { valor: null, status: "conferir", base: "sem código" } });
    expect(mesclarRepetidos([semCodigo(), semCodigo()])).toHaveLength(2);
  });
});

describe("herdarMedida", async () => {
  const { herdarMedida } = await import("../../src/lib/regras/cruzamento");
  const { comMedida, esquadria } = await import("./fabrica");

  it("item sem medida herda a medida do mesmo código achada em outra página", () => {
    const comCota = esquadria({ medida: comMedida(1500, 1200) });
    const semCota = esquadria({ medida: { valor: null, status: "conferir", base: "sem cota na planta" } });
    const [, herdado] = herdarMedida([comCota, semCota]);
    expect(herdado?.medida).toEqual(comCota.medida);
  });

  it("código diferente ou sem código: não herda", () => {
    const comCota = esquadria({ medida: comMedida(1500, 1200) });
    const outro = esquadria({ codigo: { valor: "J99", status: "confirmado", manual: true }, medida: { valor: null, status: "conferir", base: "x" } });
    expect(herdarMedida([comCota, outro])[1]?.medida.valor).toBeNull();
  });
});
