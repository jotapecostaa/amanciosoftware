/**
 * Desenho de traço de cada tipo de esquadria, usado quando o projeto não traz
 * o desenho. É sempre marcado como ILUSTRATIVO (aria-label e selo no cartão).
 * Traço em `currentColor`: segue o tema.
 */
import type { ReactNode } from "react";
import { ROTULO_TIPO, type Tipo } from "../../lib/dominio/tipos";

const seta = (x1: number, x2: number, y: number) => (
  <path d={`M${x1} ${y}H${x2}m-4 -3 4 3-4 3`} strokeWidth={1.5} />
);

const DESENHOS: Record<Tipo, ReactNode> = {
  janela: (
    <>
      <rect x="14" y="20" width="92" height="60" />
      <rect x="20" y="26" width="42" height="48" />
      <rect x="58" y="26" width="42" height="48" />
      {seta(30, 46, 50)}
    </>
  ),
  porta_giro: (
    <>
      <rect x="38" y="8" width="44" height="86" />
      <rect x="43" y="13" width="34" height="81" />
      <path d="M71 54v6" strokeWidth={3} />
      <path d="M43 94A34 34 0 0 1 77 60" strokeDasharray="3 3" strokeWidth={1.2} />
    </>
  ),
  porta_correr: (
    <>
      <rect x="10" y="8" width="100" height="86" />
      <rect x="16" y="14" width="47" height="80" />
      <rect x="57" y="14" width="47" height="80" />
      {seta(28, 48, 54)}
    </>
  ),
  porta_janela: (
    <>
      <rect x="24" y="8" width="72" height="86" />
      <rect x="29" y="13" width="33" height="81" />
      <rect x="58" y="13" width="33" height="81" />
      <path d="M29 66h62" strokeWidth={1.2} />
      {seta(36, 52, 40)}
    </>
  ),
  maxim_ar: (
    <>
      <rect x="26" y="18" width="68" height="64" />
      <rect x="32" y="24" width="56" height="52" />
      <path d="M32 76 60 24l28 52" strokeDasharray="3 3" strokeWidth={1.2} />
    </>
  ),
  basculante: (
    <>
      <rect x="26" y="18" width="68" height="64" />
      <path d="M32 36h56M32 50h56M32 64h56" />
      <path d="M32 30l56 -2M32 44l56 -2M32 58l56 -2M32 72l56 -2" strokeWidth={1} strokeDasharray="2 3" />
    </>
  ),
  fachada: (
    <>
      <rect x="10" y="8" width="100" height="86" />
      <path d="M43 8v86M77 8v86M10 37h100M10 66h100" />
    </>
  ),
  outro: (
    <>
      <rect x="22" y="14" width="76" height="72" />
      <rect x="30" y="22" width="60" height="56" strokeDasharray="4 4" strokeWidth={1.2} />
    </>
  ),
};

interface IlustracaoProps {
  tipo: Tipo;
  className?: string;
  /** true quando o texto ao lado já diz o que é (ex.: linha da lista). */
  decorativa?: boolean;
}

export function IlustracaoTipo({ tipo, className = "", decorativa = false }: IlustracaoProps) {
  const acessivel = decorativa
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": `${ROTULO_TIPO[tipo]} — imagem ilustrativa` } as const);
  return (
    <svg
      viewBox="0 0 120 100"
      {...acessivel}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      {DESENHOS[tipo]}
    </svg>
  );
}
