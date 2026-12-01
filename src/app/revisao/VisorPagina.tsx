/**
 * Visor da página do projeto de onde veio a informação, com a região da
 * esquadria destacada (o resto da página escurece).
 *
 * Modo recorte: a pessoa arrasta um retângulo sobre a página para definir
 * (ou corrigir) a imagem da esquadria.
 */
import { Crop, FileQuestion, X } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { Miniatura } from "../../components/Miniatura";
import { Botao } from "../../components/ui/Botao";
import type { PaginaSalva } from "../../lib/db/banco";
import type { Caixa } from "../../lib/dominio/tipos";

interface VisorPaginaProps {
  pagina: PaginaSalva | undefined;
  nomeArquivo: string;
  caixa?: Caixa;
  /** Texto do projeto que comprova o dado em foco. */
  trecho?: string;
  modoRecorte: boolean;
  aoDefinirCaixa: (caixa: Caixa) => void;
  aoSairDoRecorte: () => void;
}

/** Caixa 0–1000 → posição em % para o destaque. */
const posicao = ([y1, x1, y2, x2]: Caixa) => ({
  top: `${Math.min(y1, y2) / 10}%`,
  left: `${Math.min(x1, x2) / 10}%`,
  height: `${Math.abs(y2 - y1) / 10}%`,
  width: `${Math.abs(x2 - x1) / 10}%`,
});

export function VisorPagina({ pagina, nomeArquivo, caixa, trecho, modoRecorte, aoDefinirCaixa, aoSairDoRecorte }: VisorPaginaProps) {
  const area = useRef<HTMLDivElement>(null);
  const inicio = useRef<[number, number] | null>(null);
  const [desenho, setDesenho] = useState<Caixa | null>(null);

  if (!pagina) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-cartao border border-dashed border-linha px-6 py-16 text-center text-sm text-suave">
        <FileQuestion className="size-6" strokeWidth={1.5} aria-hidden />
        Este item não tem página de origem no projeto.
      </div>
    );
  }

  /** Ponto do ponteiro na escala 0–1000 da página. */
  const ponto = (e: PointerEvent): [number, number] => {
    const r = area.current!.getBoundingClientRect();
    const limitar = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
    return [limitar(((e.clientY - r.top) / r.height) * 1000), limitar(((e.clientX - r.left) / r.width) * 1000)];
  };

  const destaque = modoRecorte ? desenho : caixa;

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">
          {nomeArquivo} · página {pagina.numero}
        </span>
        {modoRecorte && <span className="shrink-0 text-destaque">Arraste sobre o desenho</span>}
      </figcaption>

      <div
        ref={area}
        className={`relative overflow-hidden rounded-cartao border border-linha bg-white ${modoRecorte ? "cursor-crosshair touch-none" : ""}`}
        onPointerDown={(e) => {
          if (!modoRecorte) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inicio.current = ponto(e);
          setDesenho([...inicio.current, ...inicio.current] as Caixa);
        }}
        onPointerMove={(e) => {
          if (!modoRecorte || !inicio.current) return;
          setDesenho([...inicio.current, ...ponto(e)] as Caixa);
        }}
        onPointerUp={() => {
          inicio.current = null;
        }}
      >
        <Miniatura
          blob={pagina.imagem}
          alt={`${nomeArquivo}, página ${pagina.numero}`}
          style={{ aspectRatio: `${pagina.largura} / ${pagina.altura}` }}
          className="block w-full select-none object-contain"
          draggable={false}
        />
        {destaque && (
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-sm ring-2 ring-acao shadow-[0_0_0_9999px_rgb(10_16_19/0.38)] transition-[top,left,width,height] duration-200 ease-suave"
            style={posicao(destaque)}
          />
        )}
      </div>

      {modoRecorte ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Botao
            variante="fantasma"
            Icone={X}
            onClick={() => {
              setDesenho(null);
              aoSairDoRecorte();
            }}
          >
            Cancelar
          </Botao>
          <Botao
            Icone={Crop}
            disabled={!desenho || Math.abs(desenho[2] - desenho[0]) < 10 || Math.abs(desenho[3] - desenho[1]) < 10}
            onClick={() => {
              if (desenho) aoDefinirCaixa(desenho);
              setDesenho(null);
            }}
          >
            Usar este recorte
          </Botao>
        </div>
      ) : (
        trecho && (
          <blockquote className="rounded-xl bg-superficie-2 px-4 py-3 text-sm">
            <span className="text-suave">No projeto: </span>“{trecho}”
          </blockquote>
        )
      )}
    </figure>
  );
}
