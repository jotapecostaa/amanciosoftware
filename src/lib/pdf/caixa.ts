/**
 * Conversão da caixa devolvida pela IA para pixels da imagem da página.
 *
 * O Gemini devolve caixas como [ymin, xmin, ymax, xmax] numa escala de 0 a 1000
 * (documentação oficial). Aqui viram {x, y, w, h} em pixels, com 3% de margem
 * de respiro em volta (o desenho não fica colado na borda do recorte).
 */
import type { Caixa } from "../dominio/tipos";

const MARGEM = 0.03;

export interface Retangulo {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Caixa 0–1000 → retângulo em pixels, com margem e sem sair da imagem. */
export function caixaParaPixels(caixa: Caixa, largura: number, altura: number): Retangulo {
  const [y1, x1, y2, x2] = caixa;
  const topo = (Math.min(y1, y2) / 1000) * altura;
  const base = (Math.max(y1, y2) / 1000) * altura;
  const esquerda = (Math.min(x1, x2) / 1000) * largura;
  const direita = (Math.max(x1, x2) / 1000) * largura;

  const mx = (direita - esquerda) * MARGEM;
  const my = (base - topo) * MARGEM;
  const x = Math.max(0, Math.round(esquerda - mx));
  const y = Math.max(0, Math.round(topo - my));
  const fimX = Math.min(largura, Math.round(direita + mx));
  const fimY = Math.min(altura, Math.round(base + my));
  return { x, y, w: fimX - x, h: fimY - y };
}
