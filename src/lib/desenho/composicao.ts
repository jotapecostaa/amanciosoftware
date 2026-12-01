/**
 * Composição da esquadria a partir do nome do modelo (o que o desenho precisa):
 * abertura, nº de folhas, quantas são fixas, bandeira, peitoril, veneziana, canto.
 *
 * Lê o mesmo texto que vai para o W.Vetro ("PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA"),
 * então desenho e nome sempre contam a mesma história.
 */
import { normalizar } from "../regras/texto";
import type { Tipo } from "../dominio/tipos";

export type Abertura = "correr" | "giro" | "maxim" | "basculante" | "fixa" | "camarao" | "pivotante";

export interface Composicao {
  abertura: Abertura;
  /** Folhas do módulo principal. */
  folhas: number;
  /** Quantas das folhas de correr são fixas (ficam nas pontas). */
  fixas: number;
  bandeira?: "fixa" | "maxim" | "basculante";
  peitoril?: "fixo" | "maxim";
  veneziana: boolean;
  canto: boolean;
  persiana: boolean;
  /** Porta: desenho mais alto, sem peitoril. */
  porta: boolean;
}

const FOLHAS_COMUNS: Record<Abertura, number> = { correr: 2, giro: 1, maxim: 1, basculante: 1, fixa: 1, camarao: 3, pivotante: 1 };

/** "maxim-ar"/"maxim ar" → "maxim"; "basculante" → "basculante"; "fixo/fixa" → "fixa". */
function tipoDoModulo(t: string): "fixa" | "maxim" | "basculante" {
  if (/maxim/.test(t)) return "maxim";
  if (/bascul/.test(t)) return "basculante";
  return "fixa";
}

export function lerComposicao(tipo: Tipo | null, modelo: string | null, persiana: boolean): Composicao {
  let t = normalizar(modelo ?? "");

  // Partes de cima e de baixo saem do texto antes de ler a abertura principal
  // (senão "bandeira maxim-ar" faria a janela inteira virar maxim-ar).
  let bandeira: Composicao["bandeira"];
  let peitoril: Composicao["peitoril"];
  t = t.replace(/bandeira[^|,(]*/g, (trecho) => {
    bandeira = tipoDoModulo(trecho);
    return " ";
  });
  t = t.replace(/peitoril[^|,(]*/g, (trecho) => {
    peitoril = tipoDoModulo(trecho) === "maxim" ? "maxim" : "fixo";
    return " ";
  });
  if (/fix[oa] (inferior|embaixo|em baixo)|sobre fix/.test(t)) peitoril ??= "fixo";
  if (/fix[oa] superior|fix[oa] em cima/.test(t)) bandeira ??= "fixa";

  const abertura: Abertura =
    /maxim/.test(t) || tipo === "maxim_ar"
      ? "maxim"
      : /bascul/.test(t) || tipo === "basculante"
        ? "basculante"
        : /camarao/.test(t)
          ? "camarao"
          : /pivot/.test(t)
            ? "pivotante"
            : /correr/.test(t) || tipo === "porta_correr" || tipo === "porta_janela"
              ? "correr"
              : /giro|abrir/.test(t) || tipo === "porta_giro"
                ? "giro"
                : /\bfix[oa]\b/.test(t) && tipo === "janela"
                  ? "fixa"
                  : tipo === "janela"
                    ? "correr"
                    : "fixa";

  const folhas = Number(/(\d+)\s*folhas?/.exec(t)?.[1] ?? FOLHAS_COMUNS[abertura]);
  const fixasEscritas = /(\d+)\s*(?:folhas\s*)?fix[oa]s/.exec(t);
  const fixas = abertura !== "correr" ? 0 : fixasEscritas ? Number(fixasEscritas[1]) : /fix[oa]s? laterais|com fix|\|\s*fix[oa]s?\s*(\||$)/.test(t) ? Math.min(2, Math.max(0, folhas - 2)) : 0;

  return {
    abertura,
    folhas: Math.max(1, Math.min(8, folhas)),
    fixas: Math.max(0, Math.min(folhas - 1, fixas)),
    bandeira,
    peitoril: tipo?.startsWith("porta") ? undefined : peitoril,
    veneziana: /venezian/.test(t),
    canto: /canto/.test(t),
    persiana,
    porta: !!tipo?.startsWith("porta"),
  };
}
