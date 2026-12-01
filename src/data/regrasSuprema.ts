/**
 * Regras de fábrica da linha Suprema (ver docs/pesquisa-tecnica.md).
 *
 * Fonte principal: catálogo técnico oficial da Suprema (Alcoa, GMPE 009, ago/2004),
 * capítulo 4 "Diagramas de dimensões". Lá não existe UMA altura máxima: cada
 * tipologia tem curvas de altura máxima × largura total para cada pressão de
 * ensaio (80, 100, 120 e 150 kg/m²), e a versão com perfil de reforço (SU-0049,
 * SU-0047, SU-0044) aguenta mais. Os pontos abaixo foram lidos dos gráficos
 * (precisão de ± 20 mm). Os perfis SU- são os mesmos nas extrusoras atuais
 * (Alucentro, Poliformas...), mas CONFIRMAR com o fornecedor da Amancio.
 *
 * Porta de giro não tem diagrama no catálogo: fica a referência do blog (só "avaliar").
 * Tudo editável em Ajustes.
 */
import type { CurvaSuprema, RegraSuprema } from "../lib/regras/suprema";

const ALCOA = "Catálogo técnico Suprema, Alcoa GMPE 009 (ago/2004)";
const DATA_ALCOA = "2004-08-01";
const BLOG = "FG Esquadrias, blog \"Dimensões limites da Linha Suprema\" (não oficial)";
const PESO = "Não ultrapassar 70 kg por folha";

/** Monta as curvas a partir de { pressão: [[largura, altura máx.], ...] }. */
const curvas = (porPressao: Record<number, [number, number][]>): CurvaSuprema[] =>
  Object.entries(porPressao).map(([pressao, pontos]) => ({ pressao: Number(pressao), pontos }));

/** Janela/porta de correr 2 folhas, perfis simples (pág. 20). */
const CORRER_2_SIMPLES = curvas({
  80: [[1030, 1550], [1200, 1480], [1400, 1405], [1600, 1345], [1800, 1290], [2000, 1250], [2150, 1220]],
  100: [[1030, 1435], [1200, 1370], [1400, 1305], [1600, 1245], [1800, 1195], [2000, 1155], [2150, 1130]],
  120: [[1030, 1350], [1200, 1295], [1400, 1235], [1600, 1180], [1800, 1130], [2000, 1095], [2150, 1070]],
  150: [[1050, 1245], [1200, 1200], [1400, 1140], [1600, 1085], [1800, 1040], [2000, 1000], [2120, 975]],
});

/** 2 folhas com travessa de reforço SU-0049 (pág. 23). */
const CORRER_2_SU0049 = curvas({
  80: [[1120, 2650], [1400, 2490], [1600, 2390], [1800, 2290], [2000, 2180], [2200, 2090], [2380, 2020]],
  100: [[1100, 2460], [1400, 2290], [1600, 2190], [1800, 2090], [2000, 1980], [2200, 1880], [2380, 1810]],
  120: [[1100, 2330], [1400, 2150], [1600, 2040], [1800, 1930], [2000, 1820], [2200, 1720], [2380, 1650]],
  150: [[1110, 2180], [1400, 2000], [1600, 1880], [1800, 1760], [2000, 1640], [2200, 1540], [2380, 1480]],
});

/** 2 folhas com SU-0047 + SU-0049 (pág. 24). */
const CORRER_2_SU0047 = curvas({
  80: [[1230, 2980], [1400, 2880], [1600, 2780], [1800, 2680], [2000, 2590], [2200, 2500], [2400, 2410], [2600, 2330]],
  100: [[1230, 2740], [1600, 2560], [2000, 2380], [2400, 2230], [2600, 2160]],
  120: [[1230, 2590], [1600, 2400], [2000, 2220], [2400, 2070], [2600, 1990]],
  150: [[1230, 2420], [1600, 2190], [2000, 2010], [2400, 1860], [2600, 1790]],
});

/** Central 4 folhas, perfis simples SU-0039/0291 (pág. 21). */
const CORRER_4_SIMPLES = curvas({
  80: [[2080, 1580], [2400, 1510], [2800, 1430], [3200, 1360], [3700, 1295]],
  100: [[2080, 1465], [2400, 1400], [2800, 1330], [3200, 1265], [3700, 1205]],
  120: [[2080, 1385], [2400, 1320], [2800, 1250], [3200, 1190], [3700, 1130]],
  150: [[2080, 1280], [2400, 1220], [2800, 1160], [3200, 1105], [3700, 1060]],
});

/** Central 4 folhas com SU-0044/0291 (pág. 25). */
const CORRER_4_SU0044 = curvas({
  80: [[2300, 2600], [2800, 2450], [3200, 2350], [3600, 2260], [3920, 2190]],
  100: [[2300, 2430], [2800, 2280], [3200, 2180], [3600, 2110], [3920, 2060]],
  120: [[2300, 2280], [2800, 2140], [3200, 2050], [3600, 1980], [3920, 1940]],
  150: [[2300, 2110], [2800, 1990], [3200, 1900], [3600, 1840], [3920, 1790]],
});

const alcoa = { fonte: ALCOA, data: DATA_ALCOA, confiavel: true } as const;

/** As mesmas regras de correr valem para porta de correr e porta-janela. */
const portasDeCorrer = (tipo: "porta_correr" | "porta_janela"): RegraSuprema[] => [
  { ...alcoa, id: `${tipo}-2f-su0049`, tipo, folhas: [2], descricao: "Porta de correr 2 folhas", perfis: "SU-0040/0102 + SU-0049", curvas: CORRER_2_SU0049, pagina: 23, obs: PESO },
  { ...alcoa, id: `${tipo}-2f-su0047`, tipo, folhas: [2], descricao: "Porta de correr 2 folhas reforçada", perfis: "SU-0047 + SU-0049", curvas: CORRER_2_SU0047, pagina: 24, obs: PESO },
  { ...alcoa, id: `${tipo}-4f-su0044`, tipo, folhas: [4], descricao: "Porta de correr 4 folhas (central)", perfis: "SU-0044/0291", curvas: CORRER_4_SU0044, pagina: 25, obs: PESO },
];

export const REGRAS_SUPREMA: RegraSuprema[] = [
  { ...alcoa, id: "janela-2f-simples", tipo: "janela", folhas: [2], descricao: "Janela de correr 2 folhas", perfis: "SU-0040/0041/0102", curvas: CORRER_2_SIMPLES, pagina: 20 },
  { ...alcoa, id: "janela-2f-su0049", tipo: "janela", folhas: [2], descricao: "Janela de correr 2 folhas com reforço", perfis: "SU-0049", curvas: CORRER_2_SU0049, pagina: 23, obs: PESO },
  { ...alcoa, id: "janela-4f-simples", tipo: "janela", folhas: [4], descricao: "Janela de correr 4 folhas (central)", perfis: "SU-0039/0291", curvas: CORRER_4_SIMPLES, pagina: 21 },
  { ...alcoa, id: "janela-4f-su0044", tipo: "janela", folhas: [4], descricao: "Janela de correr 4 folhas com reforço", perfis: "SU-0044/0291", curvas: CORRER_4_SU0044, pagina: 25, obs: PESO },
  ...portasDeCorrer("porta_correr"),
  ...portasDeCorrer("porta_janela"),
  { ...alcoa, id: "maxim-ar-folha", tipo: "maxim_ar", folhas: [1], descricao: "Folha móvel do maxim-ar", larguraMax: 900, alturaMax: 900, pagina: 27 },
  { id: "blog-porta-giro", tipo: "porta_giro", descricao: "Porta de giro", larguraMax: 1000, alturaMax: 2400, fonte: BLOG, data: "2026-11-30", confiavel: false },
];
