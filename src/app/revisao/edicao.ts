/**
 * Regras da edição na revisão (funções puras, testadas).
 *
 * - O que a pessoa digita fica "confirmado" e marcado como manual ("Editado").
 * - Apagar um valor deixa "conferir" com o motivo.
 * - Aceitar uma estimativa confirma o valor sem mudar nada.
 * - Toda edição reavalia a linha Suprema (medida e tipo influenciam).
 */
import { itemVazio } from "../../lib/dominio/itemVazio";
import { CAMPOS_COM_SELO, type Campo, type Esquadria } from "../../lib/dominio/tipos";
import { avaliarSuprema, type RegraSuprema } from "../../lib/regras/suprema";

export type CampoEditavel = (typeof CAMPOS_COM_SELO)[number];

type ValorDe<K extends CampoEditavel> = Esquadria[K] extends Campo<infer T> ? T : never;

function reavaliar(e: Esquadria, regras: RegraSuprema[]): Esquadria {
  return { ...e, suprema: avaliarSuprema(e, regras), editadoPorPessoa: true };
}

/** Troca o valor de um campo pelo que a pessoa digitou (null = apagar). */
export function editarCampo<K extends CampoEditavel>(
  e: Esquadria,
  campo: K,
  valor: ValorDe<K> | null,
  regras: RegraSuprema[],
  motivoVazio = "Apagado na revisão",
): Esquadria {
  const anterior = e[campo] as Campo<ValorDe<K>>;
  const novo: Campo<ValorDe<K>> =
    valor === null || valor === ""
      ? { valor: null, status: "conferir", base: motivoVazio, manual: true, origem: anterior.origem }
      : { valor, status: "confirmado", manual: true, origem: anterior.origem };
  if (!novo.origem) delete novo.origem;
  return reavaliar({ ...e, [campo]: novo }, regras);
}

/** Confirma o valor atual (ex.: aceitar uma estimativa). */
export function aceitarCampo(e: Esquadria, campo: CampoEditavel, regras: RegraSuprema[]): Esquadria {
  const atual = e[campo];
  return reavaliar({ ...e, [campo]: { ...atual, status: "confirmado", manual: true } }, regras);
}

/** Confirma de uma vez todos os campos que têm valor (estimativas aceitas). */
export function confirmarItem(e: Esquadria, regras: RegraSuprema[]): Esquadria {
  const novo = { ...e };
  for (const c of CAMPOS_COM_SELO) {
    const atual = e[c] as Campo<unknown>;
    if (atual.valor !== null && atual.status !== "confirmado") (novo as Record<string, unknown>)[c] = { ...atual, status: "confirmado", manual: true };
  }
  return reavaliar(novo, regras);
}

/** Item novo, vazio, para a pessoa preencher à mão. */
export function novoItemManual(projetoId: string): Esquadria {
  return { ...itemVazio(projetoId, "Item adicionado à mão: preencher"), editadoPorPessoa: true };
}
