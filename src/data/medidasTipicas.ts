/**
 * Medidas típicas de partida (spec §8). Valores em mm.
 *
 * Referência inicial para estimativa grosseira, A VALIDAR PELA AMANCIO.
 * A pessoa edita esta tabela em Ajustes; esta é só a versão de fábrica.
 */
import type { MedidaTipica } from "../lib/regras/estimativa";

export const MEDIDAS_TIPICAS: MedidaTipica[] = [
  { tipo: "janela", ambiente: "quarto", largura: [1200, 1500], altura: [1000, 1200] },
  { tipo: "janela", ambiente: "sala", largura: [1500, 2500], altura: [1200, 1400] },
  { tipo: "basculante", ambiente: "banheiro", largura: [600, 800], altura: [600, 800] },
  { tipo: "maxim_ar", ambiente: "banheiro", largura: [600, 800], altura: [600, 800] },
  { tipo: "porta_giro", largura: [700, 900], altura: [2100, 2100] },
  { tipo: "porta_correr", ambiente: "sala", largura: [2000, 3000], altura: [2100, 2200] },
  { tipo: "porta_correr", ambiente: "varanda", largura: [2000, 3000], altura: [2100, 2200] },
];
