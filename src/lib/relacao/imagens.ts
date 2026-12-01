/**
 * Imagem de cada item para o PDF (no navegador): o desenho do modelo no estilo do
 * W.Vetro (src/lib/desenho), convertido em PNG — o react-pdf no navegador não
 * desenha SVG. 3× a resolução para sair nítido na impressão.
 */
import { desenhoDoItem, urlDoDesenho } from "../desenho/desenho";
import type { Esquadria } from "../dominio/tipos";

const ESCALA = 3;

async function svgParaPng(svg: string): Promise<string> {
  const img = new Image();
  img.decoding = "async";
  img.src = urlDoDesenho(svg);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * ESCALA);
  canvas.height = Math.round(img.naturalHeight * ESCALA);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

/** Desenho de cada item da relação, por id. Item que falhar fica sem imagem (o PDF sai igual). */
export async function prepararImagens(itens: Esquadria[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  for (const e of itens.filter((i) => i.incluido)) {
    try {
      mapa.set(e.id, await svgParaPng(desenhoDoItem(e, false)));
    } catch (erro) {
      console.error("Desenho do item não pôde ser preparado:", erro);
    }
  }
  return mapa;
}
