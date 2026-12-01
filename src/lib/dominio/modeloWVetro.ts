/**
 * Nome do modelo no formato do W.Vetro, para achar o modelo certo na hora de lançar:
 * "Janela de correr 02 folhas", "Maxim-ar 01 folha com fixo inferior",
 * "Janela de canto de correr 04 folhas". (No W.Vetro: linha → modelo → medidas;
 * o nº de folhas vai com 2 dígitos.)
 *
 * A descrição lida do projeto é PRESERVADA (fixos, bandeiras, canto, veneziana,
 * divisões...): aqui só se ajusta a forma — tipologia na frente, folhas com 2 dígitos,
 * inicial maiúscula e persiana integrada quando o projeto diz. Sem descrição nenhuma,
 * o nome sai do tipo.
 */
import { normalizar } from "../regras/texto";
import { ROTULO_TIPO, type Esquadria, type Tipo } from "./tipos";

/** Tipos que, sem número escrito, são de 1 folha. */
const UMA_FOLHA = new Set<Tipo>(["maxim_ar", "basculante", "porta_giro"]);

/** Palavras que já dizem a tipologia; sem nenhuma, o texto ganha o nome do tipo na frente. */
const DIZ_TIPOLOGIA = /\b(janela|porta|maxim|bascul|fachada|vitro|veneziana|guilhotina|pele de vidro|box|portao|gradil)/;

/** "correr 2 folhas" numa janela → "Janela de correr 2 folhas". */
function comTipologia(texto: string, tipo: Tipo | null): string {
  if (!tipo || DIZ_TIPOLOGIA.test(normalizar(texto))) return texto;
  const palavra = tipo.startsWith("porta") ? "Porta" : tipo === "janela" ? "Janela" : ROTULO_TIPO[tipo];
  return /^(de |do |da )|^(correr|abrir|giro)\b/i.test(texto) ? `${palavra} de ${texto.replace(/^(de|do|da)\s+/i, "")}` : `${palavra} ${texto}`;
}

/** "2 folhas" → "02 folhas"; "1 folhas" → "01 folha". */
const folhasComDoisDigitos = (texto: string) =>
  texto.replace(/\b(\d{1,2})\s*folhas?\b/gi, (_, n: string) => `${n.padStart(2, "0")} ${Number(n) === 1 ? "folha" : "folhas"}`);

export function modeloWVetro(e: Esquadria): string {
  const tipo = e.tipo.valor;
  let nome = e.modelo.valor?.trim().replace(/\s+/g, " ") ?? "";
  if (!nome) {
    if (!tipo) return "Tipo a conferir";
    nome = ROTULO_TIPO[tipo];
  }
  nome = folhasComDoisDigitos(comTipologia(nome, tipo));
  // Tipo de 1 folha sem número escrito e sem mais nada: "Maxim-ar" → "Maxim-ar 01 folha".
  if (tipo && UMA_FOLHA.has(tipo) && !/\bfolhas?\b/i.test(nome) && normalizar(nome) === normalizar(ROTULO_TIPO[tipo])) nome += " 01 folha";
  if (e.persiana.valor === "sim" && !/persiana/i.test(nome)) nome += " com persiana integrada";
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}
