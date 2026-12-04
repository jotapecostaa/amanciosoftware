/**
 * Composição da esquadria a partir do nome do modelo (o que o desenho precisa):
 * abertura, nº de folhas, quantas são fixas, bandeira, peitoril, preenchimento, canto, grade da fachada.
 *
 * Lê o mesmo texto que vai para o W.Vetro ("PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA"),
 * então desenho e nome sempre contam a mesma história.
 */
import { normalizar } from "../regras/texto";
import type { Tipo } from "../dominio/tipos";

export type Abertura = "correr" | "giro" | "maxim" | "basculante" | "fixa" | "camarao" | "pivotante";

/** O que fecha a folha: vidro, veneziana (lâminas), ripado (réguas em pé), lambri (réguas deitadas) ou chapa (cega). */
export type Preenchimento = "vidro" | "veneziana" | "ripado" | "lambri" | "chapa";

/** Fachada/pele de vidro em módulos. Colunas e linhas não escritas saem da medida no desenho. */
export interface Grade {
  colunas?: number;
  linhas?: number;
  /** Quantos módulos são maxim-ar (o resto é fixo). */
  maxim: number;
}

export interface Composicao {
  abertura: Abertura;
  /** Folhas do módulo principal. */
  folhas: number;
  /** Quantas das folhas de correr são fixas (ficam nas pontas). */
  fixas: number;
  bandeira?: "fixa" | "maxim" | "basculante";
  peitoril?: "fixo" | "maxim";
  preenchimento: Preenchimento;
  canto: boolean;
  /** Só em fachada/pele de vidro: o desenho vira uma grade de módulos. */
  grade?: Grade;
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

/** Veneziana manda sobre "cega" ("01 VENEZIANA CEGA" continua veneziana). */
function lerPreenchimento(t: string): Preenchimento {
  if (/venezian/.test(t)) return "veneziana";
  if (/\bripa/.test(t)) return "ripado";
  if (/lambri/.test(t)) return "lambri";
  if (/\bchapa|\bceg[oa]\b/.test(t)) return "chapa";
  return "vidro";
}

const ate12 = (v: string | undefined) => (v && Number(v) >= 1 && Number(v) <= 12 ? Number(v) : undefined);

/** "02 COLUNAS X 05 LINHAS", "2X5", "02 MÓDULOS MAXIM-AR". */
function lerGrade(t: string): Grade {
  const nxm = /\b(\d{1,2})\s*x\s*(\d{1,2})\b/.exec(t);
  const colunas = ate12(/(\d{1,2})\s*colunas?/.exec(t)?.[1] ?? nxm?.[1]);
  const linhas = ate12(/(\d{1,2})\s*(?:linhas?|fileiras?)/.exec(t)?.[1] ?? nxm?.[2]);
  const maxim = Number(/(\d{1,2})\s*(?:modulos?\s*)?maxim/.exec(t)?.[1] ?? 0);
  return { ...(colunas && { colunas }), ...(linhas && { linhas }), maxim };
}

/**
 * `vidro` = campo vidro do item: "veneziana" escrito só lá também conta
 * (teste real: o alçapão de veneziana saía desenhado de vidro).
 */
export function lerComposicao(tipo: Tipo | null, modelo: string | null, persiana: boolean, vidro: string | null = null): Composicao {
  let t = normalizar(modelo ?? "");
  const preenchimento = lerPreenchimento(`${t} ${normalizar(vidro ?? "")}`);
  const grade = tipo === "fachada" || /pele de vidro|fachada|quadricul/.test(t) ? lerGrade(t) : undefined;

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

  const abertura: Abertura = grade
    ? "fixa"
    : /maxim/.test(t) || tipo === "maxim_ar"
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
    preenchimento,
    canto: /canto/.test(t),
    ...(grade && { grade }),
    persiana,
    porta: !!tipo?.startsWith("porta"),
  };
}
