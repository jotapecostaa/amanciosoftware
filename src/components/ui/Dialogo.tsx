/**
 * Confirmação de ação destrutiva (ex.: excluir projeto), com o <dialog> nativo:
 * foco preso, Esc fecha, fundo escurecido. Usado só onde a ação não tem volta.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Botao } from "./Botao";

interface DialogoProps {
  aberto: boolean;
  titulo: string;
  children: ReactNode;
  rotuloConfirmar: string;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

export function DialogoConfirmar({ aberto, titulo, children, rotuloConfirmar, aoConfirmar, aoFechar }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);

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
      aria-labelledby="dialogo-titulo"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-cartao border border-linha bg-superficie p-6 text-texto shadow-cartao backdrop:bg-black/50"
    >
      <h2 id="dialogo-titulo" className="text-lg font-semibold">
        {titulo}
      </h2>
      <div className="mt-2 text-sm text-suave">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Botao variante="fantasma" onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao variante="perigo" onClick={aoConfirmar}>
          {rotuloConfirmar}
        </Botao>
      </div>
    </dialog>
  );
}
