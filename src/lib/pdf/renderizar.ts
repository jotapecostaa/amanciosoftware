/**
 * Renderiza as páginas de um PDF como imagens WebP (pdfjs-dist).
 *
 * Serve para miniaturas, para o visor da revisão, para os recortes das
 * esquadrias e para mandar à IA as páginas com desenho. Funciona também com
 * PDF escaneado (página só com imagem, sem texto).
 */
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import urlDoWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { canvasParaWebp, novoCanvas } from "./imagem";

GlobalWorkerOptions.workerSrc = urlDoWorker;

/** Largura padrão das páginas renderizadas, em px: boa para ler cotas pequenas. */
export const LARGURA_PAGINA = 1600;

export interface PaginaRenderizada {
  numero: number;
  imagem: Blob;
  largura: number;
  altura: number;
}

/** Conta as páginas sem renderizar. */
export async function contarPaginas(pdf: Blob): Promise<number> {
  const tarefa = getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) });
  try {
    return (await tarefa.promise).numPages;
  } finally {
    await tarefa.destroy();
  }
}

/** Gera as páginas uma a uma (não segura o PDF inteiro em imagens na memória). */
export async function* renderizarPaginas(pdf: Blob, largura = LARGURA_PAGINA): AsyncGenerator<PaginaRenderizada> {
  const tarefa = getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) });
  try {
    const doc = await tarefa.promise;
    for (let numero = 1; numero <= doc.numPages; numero++) {
      const pagina = await doc.getPage(numero);
      const original = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({ scale: largura / original.width });
      const { canvas } = novoCanvas(Math.round(viewport.width), Math.round(viewport.height));
      await pagina.render({ canvas, viewport }).promise;
      pagina.cleanup();
      yield { numero, imagem: await canvasParaWebp(canvas), largura: canvas.width, altura: canvas.height };
    }
  } finally {
    await tarefa.destroy();
  }
}
