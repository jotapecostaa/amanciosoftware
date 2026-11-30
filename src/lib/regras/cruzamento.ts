/**
 * Cruzamento entre ocorrências do mesmo código (ex.: J01 na planta e no quadro).
 * Medidas que não batem não são resolvidas por palpite: as duas viram "conferir".
 */
import type { Esquadria } from "../dominio/tipos";
import { normalizar } from "./texto";

const pagina = (e: Esquadria) => e.medida.origem?.pagina ?? e.codigo.origem?.pagina;

/** Marca como "conferir" as medidas de itens com o mesmo código e medidas diferentes. */
export function cruzar(itens: Esquadria[]): Esquadria[] {
  const grupos = new Map<string, Esquadria[]>();
  for (const e of itens) {
    if (!e.codigo.valor || !e.medida.valor) continue;
    const chave = normalizar(e.codigo.valor);
    grupos.set(chave, [...(grupos.get(chave) ?? []), e]);
  }

  const divergentes = new Map<string, string>(); // id → motivo
  for (const grupo of grupos.values()) {
    const medidas = new Set(grupo.map((e) => `${e.medida.valor!.largura}x${e.medida.valor!.altura}`));
    if (medidas.size < 2) continue;
    const paginas = [...new Set(grupo.map(pagina).filter((p) => p !== undefined))].sort((a, b) => a - b);
    const motivo = `Código repetido com medidas diferentes (págs. ${paginas.join(" e ")})`;
    for (const e of grupo) divergentes.set(e.id, motivo);
  }

  return itens.map((e) => {
    const motivo = divergentes.get(e.id);
    return motivo ? { ...e, medida: { ...e.medida, status: "conferir", base: motivo } } : e;
  });
}
