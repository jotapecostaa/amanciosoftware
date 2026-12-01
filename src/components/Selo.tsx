/**
 * Selo de confiabilidade de um dado: Confirmado, Estimado (com confiança),
 * Conferir ou Editado. Sempre ícone + texto, legível sem depender de cor
 * (vale também para impressão em preto e branco).
 */
import { CircleCheck, PencilLine, Ruler, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Campo, Status } from "../lib/dominio/tipos";

interface SeloProps {
  status: Status;
  confianca?: Campo<unknown>["confianca"];
  /** Valor digitado pela pessoa na revisão. */
  manual?: boolean;
  className?: string;
}

const ESTILO: Record<Status | "manual", { Icone: LucideIcon; classe: string; texto: string }> = {
  confirmado: { Icone: CircleCheck, classe: "bg-confirmado-fundo text-confirmado", texto: "Confirmado" },
  estimado: { Icone: Ruler, classe: "bg-estimado-fundo text-estimado", texto: "Estimado" },
  conferir: { Icone: TriangleAlert, classe: "bg-conferir-fundo text-conferir", texto: "Conferir" },
  manual: { Icone: PencilLine, classe: "bg-superficie-2 text-texto", texto: "Editado" },
};

const ROTULO_CONFIANCA = { alta: "alta", media: "média", baixa: "baixa" } as const;

export function Selo({ status, confianca, manual = false, className = "" }: SeloProps) {
  const { Icone, classe, texto } = ESTILO[manual ? "manual" : status];
  const sufixo = !manual && status === "estimado" && confianca ? ` · ${ROTULO_CONFIANCA[confianca]}` : "";
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap ${classe} ${className}`}
    >
      <Icone className="size-3.5" strokeWidth={2} aria-hidden />
      {texto}
      {sufixo}
    </span>
  );
}
