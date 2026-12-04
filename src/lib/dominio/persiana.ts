/**
 * Acionamento da persiana integrada, lido do que o projeto escreveu (modelo e observações).
 * Sem texto que diga: null — o PDF mostra só "Sim", sem inventar motor.
 */
import { normalizar } from "../regras/texto";
import type { Esquadria } from "./tipos";

export type Acionamento = "motorizada" | "manual";

export function acionamentoPersiana(e: Esquadria): Acionamento | null {
  if (e.persiana.valor !== "sim") return null;
  const t = normalizar(`${e.modelo.valor ?? ""} ${e.observacoesWVetro}`);
  if (/motoriz|automatiz|eletric|\bmotor\b/.test(t)) return "motorizada";
  if (/manual|\bfita\b|maniv|cadarco/.test(t)) return "manual";
  return null;
}
