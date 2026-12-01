/**
 * Regras da edição na revisão (funções puras, testadas).
 *
 * - O que a pessoa digita fica "confirmado" e marcado como manual ("Editado").
 * - Apagar um valor deixa "conferir" com o motivo.
 * - Aceitar uma estimativa confirma o valor sem mudar nada.
 * - Medida com a régua na planta fica "estimado", com a escala usada na base.
 * - Toda edição reavalia a linha Suprema (medida e tipo influenciam).
 */
import { itemVazio } from "../../lib/dominio/itemVazio";
import { CAMPOS_COM_SELO, type Campo, type Esquadria, type Medida } from "../../lib/dominio/tipos";
import { mm } from "../../lib/formatos";
import { alturaPadraoDe } from "../../lib/regras/escala";
import { medidaTipica, type MedidaTipica } from "../../lib/regras/estimativa";
import type { ConfigSuprema } from "../../lib/regras/configSuprema";
import { avaliarSuprema } from "../../lib/regras/suprema";

export type CampoEditavel = (typeof CAMPOS_COM_SELO)[number];

type ValorDe<K extends CampoEditavel> = Esquadria[K] extends Campo<infer T> ? T : never;

function reavaliar(e: Esquadria, suprema: ConfigSuprema): Esquadria {
  return { ...e, suprema: avaliarSuprema(e, suprema.regras, suprema.pressao), editadoPorPessoa: true };
}

/** Troca o valor de um campo pelo que a pessoa digitou (null = apagar). */
export function editarCampo<K extends CampoEditavel>(
  e: Esquadria,
  campo: K,
  valor: ValorDe<K> | null,
  suprema: ConfigSuprema,
  motivoVazio = "Apagado na revisão",
): Esquadria {
  const anterior = e[campo] as Campo<ValorDe<K>>;
  const novo: Campo<ValorDe<K>> =
    valor === null || valor === ""
      ? { valor: null, status: "conferir", base: motivoVazio, manual: true, origem: anterior.origem }
      : { valor, status: "confirmado", manual: true, origem: anterior.origem };
  if (!novo.origem) delete novo.origem;
  return reavaliar({ ...e, [campo]: novo }, suprema);
}

/** Confirma o valor atual (ex.: aceitar uma estimativa). */
export function aceitarCampo(e: Esquadria, campo: CampoEditavel, suprema: ConfigSuprema): Esquadria {
  const atual = e[campo];
  return reavaliar({ ...e, [campo]: { ...atual, status: "confirmado", manual: true } }, suprema);
}

/** Confirma de uma vez todos os campos que têm valor (estimativas aceitas). */
export function confirmarItem(e: Esquadria, suprema: ConfigSuprema): Esquadria {
  const novo = { ...e };
  for (const c of CAMPOS_COM_SELO) {
    const atual = e[c] as Campo<unknown>;
    if (atual.valor !== null && atual.status !== "confirmado") (novo as Record<string, unknown>)[c] = { ...atual, status: "confirmado", manual: true };
  }
  return reavaliar(novo, suprema);
}

/** Onde a régua foi usada: página e cota que deu a escala. */
export interface LocalRegua {
  arquivoId: string;
  pagina: number;
  cotaMm: number;
}

/**
 * Aplica uma medida tirada com a régua na planta (estimado, confiança média).
 * A outra dimensão vem da medida atual ou, sem ela, da altura padrão do tipo.
 * null = falta a outra dimensão (sem medida e sem altura padrão): medir as duas.
 */
export function medirNaPlanta(
  e: Esquadria,
  eixo: "largura" | "altura",
  valorMm: number,
  local: LocalRegua,
  tabela: MedidaTipica[],
  suprema: ConfigSuprema,
): Esquadria | null {
  const atual = e.medida.valor;
  const linha = e.tipo.valor ? medidaTipica(e.tipo.valor, e.ambiente.valor, tabela) : null;
  const padrao = !atual && eixo === "largura" && linha ? alturaPadraoDe(linha) : null;
  const outra = atual ? (eixo === "largura" ? atual.altura : atual.largura) : padrao;
  if (!outra) return null;

  const valor = eixo === "largura" ? { largura: valorMm, altura: outra } : { largura: outra, altura: valorMm };
  const partes = [`${eixo === "largura" ? "Largura" : "Altura"} medida com a régua na planta (escala pela cota de ${mm(local.cotaMm)} mm, pág. ${local.pagina})`];
  if (padrao) partes.push(`altura padrão ${mm(padrao)} mm do tipo`);
  const medida = {
    valor: { ...valor, referencia: atual?.referencia ?? "vao" },
    status: "estimado",
    confianca: "media",
    base: partes.join("; "),
    origem: { arquivoId: local.arquivoId, pagina: local.pagina },
  } satisfies Campo<Medida>;
  return reavaliar({ ...e, medida }, suprema);
}

/** Item novo, vazio, para a pessoa preencher à mão. */
export function novoItemManual(projetoId: string): Esquadria {
  return { ...itemVazio(projetoId, "Item adicionado à mão: preencher"), editadoPorPessoa: true };
}
