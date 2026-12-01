/**
 * Utilidades de imagem no navegador: canvas → WebP e foto → imagem redimensionada.
 */

const QUALIDADE_WEBP = 0.85;

/** Exporta o canvas como WebP. */
export function canvasParaWebp(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolver, rejeitar) => {
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : rejeitar(new Error("Não foi possível gerar a imagem."))),
      "image/webp",
      QUALIDADE_WEBP,
    );
  });
}

/** Cria um canvas do tamanho pedido, com fundo branco (PDFs transparentes ficam legíveis). */
export function novoCanvas(largura: number, altura: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível neste navegador.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  return { canvas, ctx };
}

/**
 * Prepara uma foto do projeto: corrige a orientação da câmera e reduz para no
 * máximo `larguraMax` px de largura (menos dados para a IA, mesma leitura).
 */
export async function imagemDeFoto(
  arquivo: Blob,
  larguraMax = 2000,
): Promise<{ imagem: Blob; largura: number; altura: number }> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, larguraMax / bitmap.width);
  const largura = Math.round(bitmap.width * escala);
  const altura = Math.round(bitmap.height * escala);
  const { canvas, ctx } = novoCanvas(largura, altura);
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();
  return { imagem: await canvasParaWebp(canvas), largura, altura };
}
