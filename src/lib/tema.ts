/**
 * Controle do tema visual (claro ou escuro).
 *
 * A escolha da pessoa fica salva no navegador. "sistema" segue o tema do
 * sistema operacional. O tema aplicado vai em `<html data-theme="claro|escuro">`,
 * e os tokens de cor em `src/styles/tokens.css` trocam a partir dele.
 */

/** Escolha da pessoa. */
export type Tema = "claro" | "escuro" | "sistema";

/** Tema efetivamente aplicado na página. */
export type TemaAplicado = "claro" | "escuro";

/** Chave usada no localStorage. Também é lida pelo script inline do index.html. */
export const CHAVE_TEMA = "amancio-scan.tema";

const TEMAS: readonly Tema[] = ["claro", "escuro", "sistema"];

/** Lê a escolha salva. Se o navegador bloquear o armazenamento, usa "sistema". */
export function lerTema(): Tema {
  try {
    const valor = localStorage.getItem(CHAVE_TEMA);
    return TEMAS.includes(valor as Tema) ? (valor as Tema) : "sistema";
  } catch {
    return "sistema";
  }
}

/** Converte a escolha em tema real, consultando o sistema quando for "sistema". */
export function resolverTema(tema: Tema): TemaAplicado {
  if (tema !== "sistema") return tema;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}

/** Aplica o tema na página. */
export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.theme = resolverTema(tema);
}

/** Salva a escolha (quando o navegador permitir) e aplica o tema. */
export function salvarTema(tema: Tema): void {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // Armazenamento bloqueado: o tema vale só até recarregar a página.
  }
  aplicarTema(tema);
}
