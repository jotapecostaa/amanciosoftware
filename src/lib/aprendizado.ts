/**
 * Aprendizado com a revisão: quando a pessoa corrige o MODELO ou o TIPO que a IA leu,
 * a correção fica guardada ("a IA leu X; o certo era Y") e entra nas instruções das
 * próximas análises. Assim o sistema vai pegando o jeito da Amancio de ler projeto.
 *
 * Fica em Ajustes (chave "aprendizado.correcoes"), vai no backup e pode ser apagada.
 */
import { ROTULO_TIPO, type Esquadria, type Tipo } from "./dominio/tipos";
import { modeloWVetro } from "./dominio/modeloWVetro";

export const AJUSTE_CORRECOES = "aprendizado.correcoes";
const LIMITE = 40;

export interface Correcao {
  campo: "modelo" | "tipo";
  lido: string;
  correto: string;
  tipo: Tipo | null;
  ambiente?: string;
  /** AAAA-MM-DD */
  data: string;
}

const valorDe = (e: Esquadria, campo: Correcao["campo"]) =>
  campo === "modelo" ? (e.modelo.valor ? modeloWVetro(e) : null) : e.tipo.valor ? ROTULO_TIPO[e.tipo.valor] : null;

/** A edição corrigiu algo que veio da IA? (Mudar o que a pessoa já tinha digitado não conta.) */
export function novaCorrecao(antes: Esquadria, depois: Esquadria): Correcao | null {
  for (const campo of ["modelo", "tipo"] as const) {
    const lido = valorDe(antes, campo);
    const correto = valorDe(depois, campo);
    if (antes[campo].manual || !lido || !correto || lido === correto) continue;
    return { campo, lido, correto, tipo: depois.tipo.valor, ambiente: depois.ambiente.valor ?? undefined, data: new Date().toISOString().slice(0, 10) };
  }
  return null;
}

/** Põe a correção na frente, sem repetir, guardando as mais recentes. */
export function acrescentarCorrecao(lista: Correcao[], c: Correcao): Correcao[] {
  return [c, ...semCorrecao(lista, c)].slice(0, LIMITE);
}

/** Tira uma correção (desfeita): mesmo campo, mesmo lido e mesmo correto. */
export const semCorrecao = (lista: Correcao[], c: Correcao) =>
  lista.filter((x) => !(x.campo === c.campo && x.lido === c.lido && x.correto === c.correto));

/** Trecho das instruções da IA com as correções (vazio se não houver). */
export function textoDasCorrecoes(lista: Correcao[]): string {
  if (lista.length === 0) return "";
  const linhas = lista.map((c) => {
    const onde = [c.tipo ? ROTULO_TIPO[c.tipo].toLowerCase() : null, c.ambiente].filter(Boolean).join(", ");
    return `   - ${c.campo === "modelo" ? "Modelo" : "Tipo"}${onde ? ` (${onde})` : ""}: a IA leu "${c.lido}"; o certo era "${c.correto}".`;
  });
  return `\n12. CORREÇÕES QUE A AMANCIO JÁ FEZ EM PROJETOS ANTERIORES — aprenda com elas e não repita o erro.
    Cada projeto é um projeto: se o desenho DESTE projeto mostrar outra coisa, siga o projeto.\n${linhas.join("\n")}`;
}
