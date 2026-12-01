/**
 * Medida pela escala da planta — o mesmo método do orçamentista com a régua:
 *   1. uma cota escrita (ex.: parede de 4,00 m) e o comprimento dela no desenho dão a escala;
 *   2. a esquadria medida no desenho vira mm por regra de três;
 *   3. a altura vem da altura padrão do tipo (tabela de Ajustes).
 *
 * Pontos e caixas na escala 0–1000 da página ([y, x] e [ymin, xmin, ymax, xmax]);
 * a conta usa o tamanho real da página em px, porque a página não é quadrada.
 */
import type { Caixa, Campo, MedicaoPlanta, Medida, Tipo } from "../dominio/tipos";
import { mm } from "../formatos";
import { medidaTipica, type MedidaTipica } from "./estimativa";

export interface TamanhoPagina {
  largura: number;
  altura: number;
}

/** Escala salva numa página: quantos mm reais vale 1 px da imagem. */
export interface EscalaPagina {
  mmPorPx: number;
  /** Cota usada para calibrar, em mm. */
  cotaMm: number;
  origem: "ia" | "manual";
}

/** Largura de esquadria aceitável vinda da escala (fora disso, a leitura falhou). */
const LARGURA_MIN = 300;
const LARGURA_MAX = 6000;

/** Distância em px entre dois pontos [y, x] (0–1000). */
export function distanciaPx(a: [number, number], b: [number, number], p: TamanhoPagina): number {
  const dy = ((b[0] - a[0]) / 1000) * p.altura;
  const dx = ((b[1] - a[1]) / 1000) * p.largura;
  return Math.hypot(dx, dy);
}

/** Comprimento em px de uma caixa fina (linha de cota, vão na parede): o lado maior. */
export function comprimentoCaixaPx([y1, x1, y2, x2]: Caixa, p: TamanhoPagina): number {
  return Math.max((Math.abs(x2 - x1) / 1000) * p.largura, (Math.abs(y2 - y1) / 1000) * p.altura);
}

/** mm por px a partir de uma cota conhecida. null se a cota ou o traço não servem. */
export function calcularEscala(cotaMm: number, cotaPx: number): number | null {
  if (!(cotaMm >= 100) || !(cotaPx >= 10)) return null;
  return cotaMm / cotaPx;
}

/** Regra de três: px × escala, arredondado para 10 mm. */
export const medirComEscala = (px: number, mmPorPx: number) => Math.round((px * mmPorPx) / 10) * 10;

/** Altura padrão da linha; sem ela (tabela antiga), o meio da faixa em múltiplo de 50. */
export function alturaPadraoDe(m: MedidaTipica): number {
  return m.alturaPadrao ?? Math.round((m.altura[0] + m.altura[1]) / 2 / 50) * 50;
}

/**
 * Medida estimada pela escala, com os dados que a IA localizou na planta.
 * null quando não dá para afirmar nada com segurança (sem altura padrão,
 * escala inválida ou largura absurda).
 */
export function medidaPelaEscala(
  m: MedicaoPlanta,
  pagina: TamanhoPagina,
  tipo: Tipo | null,
  ambiente: string | null,
  tabela: MedidaTipica[],
): Campo<Medida> | null {
  const linha = tipo ? medidaTipica(tipo, ambiente, tabela) : null;
  if (!linha) return null;
  const escala = calcularEscala(m.cota.mm, comprimentoCaixaPx(m.cota.caixa, pagina));
  if (!escala) return null;
  const largura = medirComEscala(comprimentoCaixaPx(m.vao, pagina), escala);
  if (largura < LARGURA_MIN || largura > LARGURA_MAX) return null;
  const altura = alturaPadraoDe(linha);
  const cota = m.cota.trecho ? `"${m.cota.trecho}" = ${mm(m.cota.mm)} mm` : `${mm(m.cota.mm)} mm`;
  return {
    valor: { largura, altura, referencia: "vao" },
    status: "estimado",
    confianca: "media",
    base: `Largura medida na planta pela escala (cota ${cota}, regra de três); altura padrão ${mm(altura)} mm do tipo`,
    origem: { arquivoId: m.arquivoId, pagina: m.pagina, caixa: m.vao },
  };
}

/**
 * Lê a cota digitada na régua, em mm. Com unidade, respeita ("400 cm", "4 m").
 * Sem unidade, decide pela grandeza de uma parede: até 50 é metro ("4,00"),
 * até 1000 é centímetro ("400"), acima disso já é milímetro ("4000").
 */
export function lerCota(texto: string): number | null {
  const achado = /(\d+(?:[.,]\d+)*)\s*(mm|cm|m)?/i.exec(texto.trim());
  if (!achado) return null;
  const bruto = achado[1]!;
  const numero = bruto.includes(",") ? Number(bruto.replace(/\./g, "").replace(",", ".")) : /^\d{1,3}(\.\d{3})+$/.test(bruto) ? Number(bruto.replace(/\./g, "")) : Number(bruto);
  if (!Number.isFinite(numero) || numero <= 0) return null;
  const unidade = achado[2]?.toLowerCase() ?? (numero <= 50 ? "m" : numero <= 1000 ? "cm" : "mm");
  return Math.round(numero * (unidade === "m" ? 1000 : unidade === "cm" ? 10 : 1));
}
