/**
 * Medidas típicas e alturas padrão por tipo e ambiente.
 * - Altura padrão: usada junto com a largura medida pela escala da planta.
 * - Faixas: estimativa grosseira, só quando não há cota nem escala no projeto
 *   (sempre confiança baixa, com faixa).
 */
import type { Tipo } from "../dominio/tipos";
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
