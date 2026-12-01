/**
 * Ordem das esquadrias usada na revisão e na relação.
 */
import type { Esquadria } from "./tipos";

const ordemNatural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Ordem por código (J2 antes de J10); itens sem código vão para o fim. */
export function ordenarItens(itens: Esquadria[]): Esquadria[] {
  return [...itens].sort((a, b) => {
    if (!a.codigo.valor) return b.codigo.valor ? 1 : 0;
    if (!b.codigo.valor) return -1;
    return ordemNatural.compare(a.codigo.valor, b.codigo.valor);
  });
}
