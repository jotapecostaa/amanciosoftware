/**
 * Cruzamento entre ocorrências do mesmo código (ex.: planta × quadro de esquadrias).
 */
import { describe, expect, it } from "vitest";
import { cruzar } from "../../src/lib/regras/cruzamento";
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
