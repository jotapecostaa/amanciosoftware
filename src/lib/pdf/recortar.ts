/**
 * Recorta a região de uma esquadria na imagem da página (caixa 0–1000 da IA).
 */
import type { Caixa } from "../dominio/tipos";
import { caixaParaPixels } from "./caixa";
import { canvasParaWebp, novoCanvas } from "./imagem";

/** Devolve o recorte em WebP. */
export async function recortar(imagem: Blob, caixa: Caixa): Promise<Blob> {
  const bitmap = await createImageBitmap(imagem);
  const r = caixaParaPixels(caixa, bitmap.width, bitmap.height);
  const { canvas, ctx } = novoCanvas(Math.max(1, r.w), Math.max(1, r.h));
  ctx.drawImage(bitmap, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  bitmap.close();
  return canvasParaWebp(canvas);
}
