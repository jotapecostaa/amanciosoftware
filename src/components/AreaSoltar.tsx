/**
 * Área para arrastar e soltar arquivos do projeto (ou escolher pelo botão).
 * Aceita vários PDFs e fotos de uma vez.
 */
import { FileUp } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";

interface AreaSoltarProps {
  aoReceber: (arquivos: File[]) => void;
  /** Versão menor, para a tela inicial. */
  compacta?: boolean;
}

export const ACEITA = "application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp,.heic";

export function AreaSoltar({ aoReceber, compacta = false }: AreaSoltarProps) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const dicaId = useId();

  function soltar(e: DragEvent) {
    e.preventDefault();
    setArrastando(false);
    const arquivos = [...e.dataTransfer.files];
    if (arquivos.length) aoReceber(arquivos);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setArrastando(true);
      }}
      // Passar por cima do texto ou do botão dispara "saiu" na área: só conta se saiu dela de fato.
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setArrastando(false)}
      onDrop={soltar}
      className={`group relative flex flex-col items-center justify-center gap-3 rounded-cartao border-2 border-dashed text-center transition-[border-color,background-color] duration-200 ease-suave ${
        arrastando ? "border-acao bg-confirmado-fundo" : "border-linha bg-superficie/80 hover:border-destaque"
      } ${compacta ? "px-6 py-7" : "px-6 py-12"}`}
    >
      <span className="grid size-12 place-items-center rounded-full bg-superficie-2 text-destaque transition-transform duration-200 ease-suave group-hover:-translate-y-0.5">
        <FileUp className="size-6" strokeWidth={1.5} aria-hidden />
      </span>
      <p className="text-base font-medium">
        {arrastando ? "Solte para adicionar" : "Arraste PDFs ou fotos do projeto"}
      </p>
      <p id={dicaId} className="text-sm text-suave">
        PDF, JPG, PNG ou WebP · até 50 MB por arquivo
      </p>
      <button
        type="button"
        onClick={() => entrada.current?.click()}
        aria-describedby={dicaId}
        className="mt-1 inline-flex min-h-11 items-center rounded-full bg-acao px-5 text-sm font-semibold text-acao-texto shadow-cartao transition-[filter,transform] duration-200 ease-suave hover:brightness-105 active:scale-[0.96]"
      >
        Escolher arquivos
      </button>
      <input
        ref={entrada}
        type="file"
        multiple
        accept={ACEITA}
        className="sr-only"
        tabIndex={-1}
        aria-label="Arquivos do projeto"
        onChange={(e) => {
          const arquivos = [...(e.target.files ?? [])];
          if (arquivos.length) aoReceber(arquivos);
          e.target.value = "";
        }}
      />
    </div>
  );
}
