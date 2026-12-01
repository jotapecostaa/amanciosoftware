/**
 * Configuração da avaliação Suprema salva em Ajustes: regras e pressão de ensaio da obra.
 * A chave das regras tem versão: ao trocar as regras de fábrica (v2 = curvas do
 * catálogo Alcoa), quem tinha as antigas passa a usar as novas.
 */
import { REGRAS_SUPREMA } from "../../data/regrasSuprema";
import { lerAjuste } from "../db/repositorio";
import { PRESSAO_PADRAO, type RegraSuprema } from "./suprema";

export const AJUSTE_REGRAS_SUPREMA = "regras.suprema.v2";
export const AJUSTE_PRESSAO = "suprema.pressao";

/** Pressões de ensaio dos diagramas do catálogo (kg/m²). */
export const PRESSOES = [80, 100, 120, 150] as const;

export interface ConfigSuprema {
  regras: RegraSuprema[];
  /** Pressão de ensaio da obra, em kg/m². */
  pressao: number;
}

export const CONFIG_SUPREMA_PADRAO: ConfigSuprema = { regras: REGRAS_SUPREMA, pressao: PRESSAO_PADRAO };

export async function lerConfigSuprema(): Promise<ConfigSuprema> {
  return {
    regras: await lerAjuste<RegraSuprema[]>(AJUSTE_REGRAS_SUPREMA, REGRAS_SUPREMA),
    pressao: await lerAjuste<number>(AJUSTE_PRESSAO, PRESSAO_PADRAO),
  };
}
