/**
 * Campo de texto com rótulo, ajuda e erro ligados por aria (leitor de tela
 * anuncia o erro junto com o campo).
 */
import { useId, type InputHTMLAttributes } from "react";

interface CampoTextoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  ajuda?: string;
  erro?: string;
}

export const CLASSE_ENTRADA =
  "min-h-11 w-full rounded-xl border border-linha bg-superficie px-3.5 text-base text-texto placeholder:text-suave transition-[border-color,box-shadow] duration-200 ease-suave focus:border-destaque focus:outline-none focus:ring-3 focus:ring-acao/25 aria-invalid:border-conferir";

/** Versão compacta (editores densos: revisão e ajustes). */
export const CLASSE_ENTRADA_COMPACTA = `${CLASSE_ENTRADA} min-h-10 text-sm`;

export function CampoTexto({ rotulo, ajuda, erro, className = "", id, ...resto }: CampoTextoProps) {
  const gerado = useId();
  const campoId = id ?? gerado;
  const ajudaId = `${campoId}-ajuda`;
  const erroId = `${campoId}-erro`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={campoId} className="text-sm font-medium text-texto">
        {rotulo}
      </label>
      <input
        id={campoId}
        className={CLASSE_ENTRADA}
        aria-invalid={erro ? true : undefined}
        aria-describedby={[ajuda && ajudaId, erro && erroId].filter(Boolean).join(" ") || undefined}
        {...resto}
      />
      {ajuda && !erro && (
        <p id={ajudaId} className="text-sm text-suave">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={erroId} className="text-sm font-medium text-conferir">
          {erro}
        </p>
      )}
    </div>
  );
}
