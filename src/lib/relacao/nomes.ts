/**
 * Nome do arquivo da relação, separado do gerador do PDF (que puxa a biblioteca
 * de PDF inteira e só deve carregar quando o PDF for gerado).
 */
import type { Projeto } from "../dominio/tipos";
import { normalizar } from "../regras/texto";

/** "relacao-2026-001-jose-filhos-ltda.pdf" */
export function nomeArquivoRelacao(projeto: Projeto): string {
  const slug = (t: string) => normalizar(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `relacao-${[projeto.numeroOrcamento, projeto.cliente].map(slug).filter(Boolean).join("-")}.pdf`;
}
