/**
 * Ordem das esquadrias usada na revisão e na relação.
 */
import { TIPOS, type Esquadria, type Tipo } from "./tipos";

const ordemNatural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Ordem por código (J2 antes de J10); itens sem código vão para o fim. */
export function ordenarItens(itens: Esquadria[]): Esquadria[] {
  return [...itens].sort((a, b) => {
    if (!a.codigo.valor) return b.codigo.valor ? 1 : 0;
    if (!b.codigo.valor) return -1;
    return ordemNatural.compare(a.codigo.valor, b.codigo.valor);
  });
}

/** Itens da relação (incluídos) agrupados por tipo, na ordem dos tipos e por código. */
export function agruparPorTipo(itens: Esquadria[]): { tipo: Tipo; itens: Esquadria[] }[] {
  const naRelacao = itens.filter((e) => e.incluido);
  return TIPOS.map((tipo) => ({ tipo, itens: ordenarItens(naRelacao.filter((e) => (e.tipo.valor ?? "outro") === tipo)) })).filter(
    (g) => g.itens.length > 0,
  );
}
