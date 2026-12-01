/**
 * Diálogos com o <dialog> nativo: foco preso, Esc fecha, fundo escurecido.
 * - Dialogo: base (título + conteúdo + botão fechar).
 * - DialogoConfirmar: para ação que não tem volta (ex.: excluir projeto).
 */
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Botao } from "./Botao";

interface DialogoProps {
  aberto: boolean;
  titulo: string;
  children: ReactNode;
  aoFechar: () => void;
  rodape?: ReactNode;
}

export function Dialogo({ aberto, titulo, children, aoFechar, rodape }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby={tituloId}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-cartao border border-linha bg-superficie p-6 text-texto shadow-cartao backdrop:bg-black/50 backdrop:backdrop-blur-[2px] open:transition-[opacity,scale] open:duration-200 open:ease-suave starting:open:scale-95 starting:open:opacity-0"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={tituloId} className="text-lg font-semibold">
          {titulo}
        </h2>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mt-2 -mr-2 grid size-10 place-items-center rounded-full text-suave hover:bg-superficie-2 hover:text-texto">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="mt-2 text-sm text-suave">{children}</div>
      {rodape && <div className="mt-6 flex flex-wrap justify-end gap-2">{rodape}</div>}
    </dialog>
  );
}

interface DialogoConfirmarProps {
  aberto: boolean;
  titulo: string;
  children: ReactNode;
  rotuloConfirmar: string;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

export function DialogoConfirmar({ rotuloConfirmar, aoConfirmar, ...resto }: DialogoConfirmarProps) {
  return (
    <Dialogo
      {...resto}
      rodape={
        <>
          <Botao variante="fantasma" onClick={resto.aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={aoConfirmar}>
            {rotuloConfirmar}
          </Botao>
        </>
      }
    />
  );
}
