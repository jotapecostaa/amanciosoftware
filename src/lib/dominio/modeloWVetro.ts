/**
 * Nome do modelo no formato do W.Vetro, como aparece na lista de projetos dele:
 *   "PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA"
 *   "JANELA DE CORRER 02 FOLHAS MÓVEIS | PEITORIL 01 MÓDULO FIXO"
 *   "MAXIM-AR 01 FOLHA | FIXO INFERIOR"
 * (No W.Vetro: Linha → Modelo → projeto; o 1º trecho é o "Modelo", o resto é a composição.
 *  Quantidades com 2 dígitos, tudo em maiúsculas, partes separadas por " | ".)
 *
 * A descrição lida do projeto é PRESERVADA (fixos, bandeiras, canto, veneziana,
 * divisões...): aqui só se ajusta a forma. Sem descrição nenhuma, o nome sai do tipo.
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

/** Quantidades com 2 dígitos: "2 folhas" → "02 folhas", "1 folhas" → "01 folha", "2 fixas" → "02 fixas". */
const quantidades = (texto: string) =>
  texto
    .replace(/\b(\d{1,2})\s*folhas?\b/gi, (_, n: string) => `${n.padStart(2, "0")} ${Number(n) === 1 ? "folha" : "folhas"}`)
    .replace(/\b(\d)\s+(fix|m[oó]v|m[oó]dul|venez|vidro)/gi, (_, n: string, palavra: string) => `${n.padStart(2, "0")} ${palavra}`);

/** Separa modelo e composição com " | " (onde o texto usava "com", vírgula ou parênteses). */
function separarPartes(texto: string): string {
  return texto
    .replace(/\s*\(\s*([^)]*)\)\s*/g, " | $1 ")
    .replace(/\s*,\s*(com\s+)?/gi, " | ")
    .replace(/\s+com\s+/gi, " | ")
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean)
    .join(" | ");
}

export function modeloWVetro(e: Esquadria): string {
  const tipo = e.tipo.valor;
  let nome = e.modelo.valor?.trim().replace(/\s+/g, " ") ?? "";
  if (!nome) {
    if (!tipo) return "TIPO A CONFERIR";
    nome = ROTULO_TIPO[tipo];
  }
  nome = separarPartes(quantidades(comTipologia(nome, tipo)));
  // Tipo de 1 folha sem número escrito e sem mais nada: "Maxim-ar" → "Maxim-ar 01 folha".
  if (tipo && UMA_FOLHA.has(tipo) && !/\bfolhas?\b/i.test(nome) && normalizar(nome) === normalizar(ROTULO_TIPO[tipo])) nome += " 01 folha";
  if (e.persiana.valor === "sim" && !/persiana/i.test(nome)) nome += " | persiana integrada";
  return nome.toLocaleUpperCase("pt-BR");
}
