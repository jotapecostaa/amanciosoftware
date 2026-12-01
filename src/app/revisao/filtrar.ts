/**
 * Filtro de visualização e ordem da lista da revisão.
 * (Tirar/pôr uma categoria inteira na relação é outra coisa: muda `incluido`.)
 */
import { CAMPOS_COM_SELO, type Esquadria } from "../../lib/dominio/tipos";
import { normalizar } from "../../lib/regras/texto";

export type Vista = "todos" | "conferir" | "fora";

export interface FiltroRevisao {
  vista: Vista;
  busca: string;
}

/** O item tem algum dado estimado ou para conferir? */
export const precisaConferir = (e: Esquadria) => CAMPOS_COM_SELO.some((c) => e[c].status !== "confirmado");

export function filtrarItens(itens: Esquadria[], f: FiltroRevisao): Esquadria[] {
  const busca = normalizar(f.busca);
  return itens.filter((e) => {
    if (f.vista === "conferir" && !precisaConferir(e)) return false;
    if (f.vista === "fora" && e.incluido) return false;
    if (!busca) return true;
    return [e.codigo.valor, e.ambiente.valor, e.modelo.valor].some((t) => t && normalizar(t).includes(busca));
  });
}

/** Quantos itens da relação ainda têm dado estimado ou para conferir. */
export function contarParaConferir(itens: Esquadria[]): number {
  return itens.filter((e) => e.incluido && precisaConferir(e)).length;
}

const ordemNatural = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Ordem por código (J2 antes de J10); itens sem código vão para o fim. */
export function ordenarItens(itens: Esquadria[]): Esquadria[] {
  return [...itens].sort((a, b) => {
    if (!a.codigo.valor) return b.codigo.valor ? 1 : 0;
    if (!b.codigo.valor) return -1;
    return ordemNatural.compare(a.codigo.valor, b.codigo.valor);
  });
}
