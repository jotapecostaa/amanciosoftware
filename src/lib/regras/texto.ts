/**
 * Utilidades de texto compartilhadas pelas regras e filtros.
 */

/** Minúsculas, sem acento e sem espaço nas pontas: "Quarto 1" e "QUARTO 1 " ficam iguais. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}
