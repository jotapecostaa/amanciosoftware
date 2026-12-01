/**
 * Medidas típicas e alturas padrão por tipo e ambiente.
 * - Altura padrão: usada junto com a largura medida pela escala da planta.
 * - Faixas: estimativa grosseira, só quando não há cota nem escala no projeto
 *   (sempre confiança baixa, com faixa).
 */
import { ROTULO_TIPO, type Esquadria, type Tipo } from "../dominio/tipos";
import { normalizar } from "./texto";

export interface MedidaTipica {
  tipo: Tipo;
  /** Palavra do ambiente (ex.: "quarto"). Sem ambiente = vale para qualquer um. */
  ambiente?: string;
  /** [mínimo, máximo] em mm. */
  largura: [number, number];
  altura: [number, number];
  /** Altura padrão (mm) usada com a largura medida pela escala. */
  alturaPadrao?: number;
}

/**
 * Acha a medida típica do tipo no ambiente. Prefere a linha do ambiente;
 * sem ela, usa a linha genérica do tipo; sem nenhuma, devolve null.
 */
export function medidaTipica(tipo: Tipo, ambiente: string | null, tabela: MedidaTipica[]): MedidaTipica | null {
  const doTipo = tabela.filter((m) => m.tipo === tipo);
  const amb = ambiente ? normalizar(ambiente) : "";
  const doAmbiente = doTipo.find((m) => m.ambiente && amb.includes(normalizar(m.ambiente)));
  return doAmbiente ?? doTipo.find((m) => !m.ambiente) ?? null;
}

/** Meio da faixa, em múltiplo de 10 mm. */
const meio = ([a, b]: [number, number]) => Math.round((a + b) / 2 / 10) * 10;

/** Altura padrão da linha; sem ela (tabela antiga ou campo apagado = 0), o meio da faixa em múltiplo de 50. */
export function alturaPadraoDe(m: MedidaTipica): number {
  return m.alturaPadrao && m.alturaPadrao > 0 ? m.alturaPadrao : Math.round((m.altura[0] + m.altura[1]) / 2 / 50) * 50;
}

/**
 * Todo item sai com medida: sem cota, escala nem proporção, entra a medida típica
 * do tipo e ambiente (largura do meio da faixa, altura padrão), como estimativa de
 * confiança baixa, com a faixa e a base. Tipo sem linha na tabela: usa a de janela.
 */
export function garantirMedida(e: Esquadria, tabela: MedidaTipica[]): Esquadria {
  if (e.medida.valor) return e;
  const doTipo = e.tipo.valor ? medidaTipica(e.tipo.valor, e.ambiente.valor, tabela) : null;
  const linha = doTipo ?? medidaTipica("janela", e.ambiente.valor, tabela);
  if (!linha) return e;
  const altura = alturaPadraoDe(linha);
  const referencia = "vao" as const;
  const qual = doTipo
    ? `de ${ROTULO_TIPO[linha.tipo].toLowerCase()}${linha.ambiente ? ` (${linha.ambiente})` : ""}`
    : "de janela (o tipo não tem medida típica)";
  return {
    ...e,
    medida: {
      valor: { largura: meio(linha.largura), altura, referencia },
      status: "estimado",
      confianca: "baixa",
      faixa: [
        { largura: linha.largura[0], altura: linha.altura[0], referencia },
        { largura: linha.largura[1], altura: linha.altura[1], referencia },
      ],
      base: `Sem cota nem escala no projeto: medida típica ${qual} da tabela da Amancio. Conferir na obra.`,
    },
  };
}
