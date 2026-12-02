/**
 * Cruzamento entre ocorrências do mesmo código (ex.: J01 na planta e no quadro).
 * Medidas que não batem não são resolvidas por palpite: as duas viram "conferir".
 */
import { CAMPOS_COM_SELO, TRECHO_CONTAGEM, type Esquadria } from "../dominio/tipos";
import { normalizar } from "./texto";

const pagina = (e: Esquadria) => e.medida.origem?.pagina ?? e.codigo.origem?.pagina;

const confirmados = (e: Esquadria) => CAMPOS_COM_SELO.filter((c) => e[c].status === "confirmado").length;

/** "Sala, Cozinha" → ["Sala", "Cozinha"]. */
const partesAmbiente = (e: Esquadria) => (e.ambiente.valor ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** Ambientes de todas as ocorrências, sem repetir, na ordem em que aparecem. */
function juntarAmbientes(grupo: Esquadria[], vencedor: Esquadria): Esquadria["ambiente"] {
  const vistos = new Map<string, string>();
  for (const e of [vencedor, ...grupo]) for (const a of partesAmbiente(e)) if (!vistos.has(normalizar(a))) vistos.set(normalizar(a), a);
  const valor = [...vistos.values()].join(", ");
  return valor && valor !== vencedor.ambiente.valor ? { ...vencedor.ambiente, valor } : vencedor.ambiente;
}

/** Quantidade contada nos rótulos da planta (ver marcarContagem em consistencia.ts). */
const ehContagem = (e: Esquadria) =>
  e.quantidade.status === "confirmado" && e.quantidade.valor !== null && normalizar(e.quantidade.origem?.trecho ?? "").startsWith(normalizar(TRECHO_CONTAGEM));

/**
 * Quantidade do grupo. Do quadro: ela manda. Só contagens na planta: cada parte do projeto
 * contou só as plantas que leu, então soma as de páginas e ambientes diferentes (ex.: térreo
 * e superior). Mesma página ou mesmos ambientes = a mesma planta vista duas vezes, não soma.
 */
function quantidadeDoGrupo(grupo: Esquadria[], vencedor: Esquadria): Esquadria["quantidade"] {
  const doQuadro = grupo.find((e) => e.quantidade.status === "confirmado" && e.quantidade.valor !== null && !ehContagem(e));
  if (doQuadro) return doQuadro.quantidade;
  if (!grupo.every(ehContagem)) return vencedor.quantidade;
  const porPagina = [...grupo].sort((a, b) => (pagina(a) ?? 0) - (pagina(b) ?? 0));
  const paginas = porPagina.map(pagina);
  const ambientes = grupo.map((e) => partesAmbiente(e).map(normalizar).sort().join("|"));
  if (paginas.some((p) => p === undefined) || new Set(paginas).size < grupo.length || new Set(ambientes).size < grupo.length) return vencedor.quantidade;
  const parcelas = porPagina.map((e) => e.quantidade.valor!);
  return {
    valor: parcelas.reduce((soma, n) => soma + n, 0),
    status: "confirmado",
    origem: { ...porPagina[0]!.quantidade.origem!, trecho: `contagem nas plantas: ${parcelas.join(" + ")} (págs. ${paginas.join(" e ")})` },
  };
}

/**
 * Junta itens repetidos: mesmo código e mesma medida (ex.: a IA achou J01 em
 * dois blocos de páginas). Fica o item com mais dados confirmados, com os ambientes
 * de todos e a quantidade do quadro (sem quadro, a soma das contagens). Sem código ou sem medida: nunca junta.
 */
export function mesclarRepetidos(itens: Esquadria[]): Esquadria[] {
  const grupos = new Map<string, Esquadria[]>();
  const chaveDe = (e: Esquadria) =>
    e.codigo.valor && e.medida.valor
      ? `${normalizar(e.codigo.valor)}|${e.medida.valor.largura}x${e.medida.valor.altura}`
      : null;

  for (const e of itens) {
    const chave = chaveDe(e);
    if (chave) grupos.set(chave, [...(grupos.get(chave) ?? []), e]);
  }
  const vencedores = new Map<string, Esquadria>();
  for (const grupo of grupos.values()) {
    const vencedor = grupo.reduce((melhor, e) => (confirmados(e) > confirmados(melhor) ? e : melhor));
    vencedores.set(
      vencedor.id,
      grupo.length === 1 ? vencedor : { ...vencedor, ambiente: juntarAmbientes(grupo, vencedor), quantidade: quantidadeDoGrupo(grupo, vencedor) },
    );
  }
  return itens.flatMap((e) => (chaveDe(e) === null ? [e] : vencedores.has(e.id) ? [vencedores.get(e.id)!] : []));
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
