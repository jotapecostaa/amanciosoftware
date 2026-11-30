/**
 * Medidas típicas para a estimativa grosseira (nível 4 da spec §8).
 * Só entra quando não há cota, escala nem proporção no projeto;
 * o resultado é sempre uma faixa de confiança baixa.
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
