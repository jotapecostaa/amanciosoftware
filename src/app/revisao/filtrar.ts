/**
 * Filtro de visualização e ordem da lista da revisão.
 * (Tirar/pôr uma categoria inteira na relação é outra coisa: muda `incluido`.)
 */
import { precisaConferir } from "../../lib/dominio/consistencia";
import type { Esquadria } from "../../lib/dominio/tipos";
import { normalizar } from "../../lib/regras/texto";

export type Vista = "todos" | "conferir" | "fora";

export interface FiltroRevisao {
  vista: Vista;
  busca: string;
}

/** Item da relação com dado estimado ou para conferir (fora da relação não conta). */
export const pendente = (e: Esquadria) => e.incluido && precisaConferir(e);

export function filtrarItens(itens: Esquadria[], f: FiltroRevisao): Esquadria[] {
  const busca = normalizar(f.busca);
  return itens.filter((e) => {
    if (f.vista === "conferir" && !pendente(e)) return false;
    if (f.vista === "fora" && e.incluido) return false;
    if (!busca) return true;
    return [e.codigo.valor, e.ambiente.valor, e.modelo.valor].some((t) => t && normalizar(t).includes(busca));
  });
}

/** Quantos itens da relação ainda têm dado estimado ou para conferir. */
export function contarParaConferir(itens: Esquadria[]): number {
  return itens.filter(pendente).length;
}

export { ordenarItens } from "../../lib/dominio/ordem";

/** Próximo item da relação com algo a conferir, depois do atual (dá a volta na lista). */
export function proximoAConferir(itens: Esquadria[], atualId: string | null): Esquadria | null {
  const i = itens.findIndex((e) => e.id === atualId);
  const ordem = [...itens.slice(i + 1), ...itens.slice(0, i + 1)];
  return ordem.find(pendente) ?? null;
}
