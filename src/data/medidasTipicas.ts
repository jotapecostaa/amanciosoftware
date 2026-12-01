/**
 * Medidas típicas e alturas padrão de partida. Valores em mm.
 *
 * - alturaPadrao: entra junto com a largura medida pela escala da planta
 *   (o "usamos alturas padrão" do orçamento à mão).
 * - faixas: estimativa grosseira, só quando o projeto não dá escala nem cota.
 *
 * Valores de mercado A VALIDAR PELA AMANCIO. A pessoa edita em Ajustes;
 * esta é só a versão de fábrica. Linha com ambiente vale antes da genérica.
 */
import type { MedidaTipica } from "../lib/regras/estimativa";

export const MEDIDAS_TIPICAS: MedidaTipica[] = [
  { tipo: "janela", ambiente: "quarto", largura: [1200, 1500], altura: [1000, 1200], alturaPadrao: 1200 },
  { tipo: "janela", ambiente: "sala", largura: [1500, 2500], altura: [1200, 1400], alturaPadrao: 1200 },
  { tipo: "janela", ambiente: "cozinha", largura: [1000, 1500], altura: [1000, 1200], alturaPadrao: 1000 },
  { tipo: "janela", largura: [1000, 2000], altura: [1000, 1200], alturaPadrao: 1200 },
  { tipo: "basculante", ambiente: "banheiro", largura: [600, 800], altura: [600, 800], alturaPadrao: 600 },
  { tipo: "basculante", largura: [600, 1000], altura: [600, 800], alturaPadrao: 600 },
  { tipo: "maxim_ar", ambiente: "banheiro", largura: [600, 800], altura: [600, 800], alturaPadrao: 600 },
  { tipo: "maxim_ar", largura: [600, 1200], altura: [600, 800], alturaPadrao: 600 },
  { tipo: "porta_giro", largura: [700, 900], altura: [2100, 2100], alturaPadrao: 2100 },
  { tipo: "porta_correr", ambiente: "sala", largura: [2000, 3000], altura: [2100, 2200], alturaPadrao: 2100 },
  { tipo: "porta_correr", ambiente: "varanda", largura: [2000, 3000], altura: [2100, 2200], alturaPadrao: 2100 },
  { tipo: "porta_correr", largura: [1500, 3000], altura: [2100, 2200], alturaPadrao: 2100 },
  { tipo: "porta_janela", largura: [1500, 2500], altura: [2100, 2200], alturaPadrao: 2100 },
];
