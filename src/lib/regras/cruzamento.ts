/**
 * Cruzamento entre ocorrências do mesmo código (ex.: J01 na planta e no quadro).
 * Medidas que não batem não são resolvidas por palpite: as duas viram "conferir".
 */
import { CAMPOS_COM_SELO, type Esquadria } from "../dominio/tipos";
import { normalizar } from "./texto";

const pagina = (e: Esquadria) => e.medida.origem?.pagina ?? e.codigo.origem?.pagina;

const confirmados = (e: Esquadria) => CAMPOS_COM_SELO.filter((c) => e[c].status === "confirmado").length;

/**
 * Junta itens repetidos: mesmo código e mesma medida (ex.: a IA achou J01 em
 * dois blocos de páginas). Fica o item com mais dados confirmados.
 * Itens sem código ou sem medida nunca são juntados.
 */
export function mesclarRepetidos(itens: Esquadria[]): Esquadria[] {
  const melhorPorChave = new Map<string, Esquadria>();
  const chaveDe = (e: Esquadria) =>
    e.codigo.valor && e.medida.valor
      ? `${normalizar(e.codigo.valor)}|${e.medida.valor.largura}x${e.medida.valor.altura}`
      : null;

  for (const e of itens) {
    const chave = chaveDe(e);
    if (!chave) continue;
    const atual = melhorPorChave.get(chave);
    if (!atual || confirmados(e) > confirmados(atual)) melhorPorChave.set(chave, e);
  }
  const vencedores = new Set([...melhorPorChave.values()].map((e) => e.id));
  return itens.filter((e) => chaveDe(e) === null || vencedores.has(e.id));
}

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

/**
 * Item sem medida herda a medida do mesmo código achada em outra página (ex.: J01 sem
 * cota na planta e com 1,50 x 1,20 no quadro). Prefere a confirmada. Depois disso o
 * `mesclarRepetidos` junta os dois.
 */
export function herdarMedida(itens: Esquadria[]): Esquadria[] {
  const porCodigo = new Map<string, Esquadria["medida"]>();
  for (const e of itens) {
    if (!e.codigo.valor || !e.medida.valor) continue;
    const chave = normalizar(e.codigo.valor);
    const atual = porCodigo.get(chave);
    if (!atual || (atual.status !== "confirmado" && e.medida.status === "confirmado")) porCodigo.set(chave, e.medida);
  }
  return itens.map((e) => {
    const herdada = !e.medida.valor && e.codigo.valor ? porCodigo.get(normalizar(e.codigo.valor)) : undefined;
    return herdada ? { ...e, medida: herdada } : e;
  });
}
