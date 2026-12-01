/**
 * Chip de filtro liga/desliga (ex.: tipos de esquadria na revisão).
 * Usa aria-pressed: leitor de tela anuncia "pressionado" quando ativo.
 */
import { Check } from "lucide-react";
import type { ReactNode } from "react";

interface ChipProps {
  ativo: boolean;
  aoAlternar: () => void;
  children: ReactNode;
  contagem?: number;
}

export function Chip({ ativo, aoAlternar, children, contagem }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoAlternar}
      className={`inline-flex min-h-11 items-center sm:min-h-9 gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-150 ease-suave ${
        ativo ? "border-transparent bg-marinho text-fundo escuro:bg-destaque" : "border-linha bg-superficie text-suave hover:text-texto"
      }`}
    >
      {ativo && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
      {children}
      {contagem !== undefined && <span className="tabular-nums opacity-75">{contagem}</span>}
    </button>
  );
}
