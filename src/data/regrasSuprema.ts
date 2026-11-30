/**
 * Regras de fábrica da linha Suprema (ver docs/pesquisa-tecnica.md).
 *
 * TODAS estão como `confiavel: false`: vêm de um blog não oficial ou de um
 * catálogo Alcoa de 2004. Com elas o sistema só mostra "avaliar" e cita a
 * referência. Quando chegar o catálogo atual do fornecedor da Amancio, as regras
 * são cadastradas em Ajustes como confiáveis e passam a afirmar.
 */
import type { RegraSuprema } from "../lib/regras/suprema";

const BLOG = "FG Esquadrias, blog \"Dimensões limites da Linha Suprema\" (não oficial)";
const ALCOA = "Catálogo técnico Alcoa GMPE 009, ago/2004 (antigo)";
const CONSULTA = "2026-11-30";

export const REGRAS_SUPREMA: RegraSuprema[] = [
  { id: "blog-janela", tipo: "janela", descricao: "Janela de correr 2, 3 ou 4 folhas", alturaMax: 1750, fonte: BLOG, data: CONSULTA, confiavel: false },
  { id: "blog-porta-correr", tipo: "porta_correr", descricao: "Porta de correr 2 a 6 folhas", alturaMax: 2800, fonte: BLOG, data: CONSULTA, confiavel: false },
  { id: "blog-porta-janela", tipo: "porta_janela", descricao: "Porta de correr 2 a 6 folhas", alturaMax: 2800, fonte: BLOG, data: CONSULTA, confiavel: false },
  { id: "blog-porta-giro", tipo: "porta_giro", descricao: "Porta de giro", larguraMax: 1000, alturaMax: 2400, fonte: BLOG, data: CONSULTA, confiavel: false },
  { id: "alcoa-maxim-ar", tipo: "maxim_ar", descricao: "Folha móvel do maxim-ar", larguraMax: 900, alturaMax: 900, fonte: ALCOA, data: "2004-08-01", confiavel: false },
];
