/**
 * Estado vazio que ensina o próximo passo (nunca só "nada aqui").
 */
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface VazioProps {
  Icone: LucideIcon;
  titulo: string;
  texto: string;
  acao?: ReactNode;
}

export function Vazio({ Icone, titulo, texto, acao }: VazioProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-cartao border border-dashed border-linha px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-superficie-2 text-destaque">
        <Icone className="size-6" strokeWidth={1.5} aria-hidden />
      </span>
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <p className="max-w-[42ch] text-sm text-suave">{texto}</p>
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
