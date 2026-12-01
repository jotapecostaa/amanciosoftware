/**
 * Prepara a imagem de cada item para o PDF (no navegador):
 *  - recorte do projeto (WebP) → JPEG, formato que o react-pdf aceita;
 *  - sem recorte → ilustração do tipo em SVG vetorial (nítida na impressão).
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IlustracaoTipo } from "../../components/ilustracoes/IlustracaoTipo";
import type { Esquadria } from "../dominio/tipos";

const TINTA = "#001c51";

async function webpParaJpeg(blob: Blob): Promise<string> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

function ilustracaoSvg(e: Esquadria): string {
  const svg = renderToStaticMarkup(createElement(IlustracaoTipo, { tipo: e.tipo.valor ?? "outro", decorativa: true }))
    .replaceAll("currentColor", TINTA)
    .replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="100"');
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/** Imagem de cada item da relação, por id. */
export async function prepararImagens(itens: Esquadria[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  for (const e of itens.filter((i) => i.incluido)) {
    try {
      mapa.set(e.id, e.imagem.recorte ? await webpParaJpeg(e.imagem.recorte) : ilustracaoSvg(e));
    } catch (erro) {
      console.error("Imagem do item não pôde ser preparada:", erro);
      mapa.set(e.id, ilustracaoSvg(e));
    }
  }
  return mapa;
}
