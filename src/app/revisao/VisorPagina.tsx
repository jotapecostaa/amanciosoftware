/**
 * Visor da página do projeto de onde veio a informação.
 *
 * - A região da esquadria fica destacada (o resto escurece).
 * - Zoom: botões +/−, "Ajustar", Ctrl + roda do mouse, duplo clique; arrastar move.
 *   "Ver destaque" enquadra a esquadria.
 * - Modo recorte: a pessoa arrasta um retângulo para definir a imagem da esquadria.
 */
import { Crop, FileQuestion, Focus, Maximize, X, ZoomIn, ZoomOut } from "lucide-react";
import { useRef, useState, type PointerEvent, type ReactNode, type WheelEvent } from "react";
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

const NIVEIS = [1, 1.5, 2, 3, 4];

/** Caixa 0–1000 → posição em % para o destaque. */
const posicao = ([y1, x1, y2, x2]: Caixa) => ({
  top: `${Math.min(y1, y2) / 10}%`,
  left: `${Math.min(x1, x2) / 10}%`,
  height: `${Math.abs(y2 - y1) / 10}%`,
  width: `${Math.abs(x2 - x1) / 10}%`,
});

function BotaoZoom({ rotulo, aoClicar, desativado, children }: { rotulo: string; aoClicar: () => void; desativado?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      disabled={desativado}
      aria-label={rotulo}
      title={rotulo}
      className="grid size-10 place-items-center rounded-full text-texto transition-colors duration-150 hover:bg-superficie-2 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function VisorPagina({ pagina, nomeArquivo, caixa, trecho, modoRecorte, aoDefinirCaixa, aoSairDoRecorte }: VisorPaginaProps) {
  const moldura = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const inicioRecorte = useRef<[number, number] | null>(null);
  const arrasto = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const [desenho, setDesenho] = useState<Caixa | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  if (!pagina) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-cartao border border-dashed border-linha px-6 py-16 text-center text-sm text-suave">
        <FileQuestion className="size-6" strokeWidth={1.5} aria-hidden />
        Este item não tem página de origem no projeto.
      </div>
    );
  }

  /** Mantém a página dentro da moldura (sem sobrar fundo vazio). */
  const limitar = (z: number, x: number, y: number) => {
    const m = moldura.current;
    if (!m) return { x, y };
    const w = m.clientWidth;
    const h = m.clientHeight;
    return { x: Math.min(0, Math.max(w - w * z, x)), y: Math.min(0, Math.max(h - h * z, y)) };
  };

  /** Muda o zoom mantendo fixo o ponto (cx, cy) da moldura (padrão: o centro). */
  const aplicarZoom = (novo: number, cx?: number, cy?: number) => {
    const m = moldura.current;
    const px = cx ?? (m ? m.clientWidth / 2 : 0);
    const py = cy ?? (m ? m.clientHeight / 2 : 0);
    const fator = novo / zoom;
    setZoom(novo);
    setPos(limitar(novo, px - (px - pos.x) * fator, py - (py - pos.y) * fator));
  };
  const nivel = (passo: 1 | -1) => NIVEIS[Math.max(0, Math.min(NIVEIS.length - 1, NIVEIS.indexOf(zoom) + passo))] ?? 1;

  /** Enquadra a caixa destacada no centro, com zoom. */
  const verDestaque = () => {
    const m = moldura.current;
    if (!m || !caixa) return;
    const [y1, x1, y2, x2] = caixa;
    const z = Math.min(4, Math.max(1.5, 600 / Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)));
    const cx = (((x1 + x2) / 2) / 1000) * m.clientWidth;
    const cy = (((y1 + y2) / 2) / 1000) * m.clientHeight;
    setZoom(z);
    setPos(limitar(z, m.clientWidth / 2 - z * cx, m.clientHeight / 2 - z * cy));
  };

  /** Ponto do ponteiro na escala 0–1000 da página (já considera o zoom). */
  const ponto = (e: PointerEvent): [number, number] => {
    const r = area.current!.getBoundingClientRect();
    const lim = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
    return [lim(((e.clientY - r.top) / r.height) * 1000), lim(((e.clientX - r.left) / r.width) * 1000)];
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

      <div className="relative">
        <div
          ref={moldura}
          className={`relative overflow-hidden rounded-cartao border border-linha bg-white ${zoom > 1 && !modoRecorte ? "cursor-grab active:cursor-grabbing" : ""} ${modoRecorte ? "cursor-crosshair" : ""} touch-none`}
          style={{ aspectRatio: `${pagina.largura} / ${pagina.altura}` }}
          onWheel={(e: WheelEvent) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            aplicarZoom(nivel(e.deltaY < 0 ? 1 : -1), e.clientX - r.left, e.clientY - r.top);
          }}
          onDoubleClick={(e) => {
            if (modoRecorte) return;
            const r = e.currentTarget.getBoundingClientRect();
            aplicarZoom(zoom > 1 ? 1 : 2, e.clientX - r.left, e.clientY - r.top);
          }}
          onPointerDown={(e) => {
            if (modoRecorte || zoom === 1) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            arrasto.current = { x: e.clientX, y: e.clientY, tx: pos.x, ty: pos.y };
          }}
          onPointerMove={(e) => {
            const a = arrasto.current;
            if (a) setPos(limitar(zoom, a.tx + e.clientX - a.x, a.ty + e.clientY - a.y));
          }}
          onPointerUp={() => {
            arrasto.current = null;
          }}
        >
          <div
            ref={area}
            data-zoom={zoom}
            className="absolute inset-0 origin-top-left transition-transform duration-200 ease-suave"
            style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})` }}
            onPointerDown={(e) => {
              if (!modoRecorte) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              inicioRecorte.current = ponto(e);
              setDesenho([...inicioRecorte.current, ...inicioRecorte.current] as Caixa);
            }}
            onPointerMove={(e) => {
              if (!modoRecorte || !inicioRecorte.current) return;
              setDesenho([...inicioRecorte.current, ...ponto(e)] as Caixa);
            }}
            onPointerUp={() => {
              inicioRecorte.current = null;
            }}
          >
            <Miniatura blob={pagina.imagem} alt={`${nomeArquivo}, página ${pagina.numero}`} className="block size-full select-none object-contain" draggable={false} />
            {destaque && (
              <div
                aria-hidden
                className="pointer-events-none absolute rounded-sm ring-2 ring-acao shadow-[0_0_0_9999px_rgb(10_16_19/0.22)] transition-[top,left,width,height] duration-200 ease-suave"
                style={posicao(destaque)}
              />
            )}
          </div>
        </div>

        {/* Controles de zoom: fora da área arrastável (o arrasto capturava o clique) */}
        <div className="absolute right-2 bottom-2 flex items-center rounded-full border border-linha bg-superficie/95 p-0.5 shadow-cartao backdrop-blur" role="group" aria-label="Zoom da página">
          <BotaoZoom rotulo="Afastar" aoClicar={() => aplicarZoom(nivel(-1))} desativado={zoom === 1}>
            <ZoomOut className="size-4" aria-hidden />
          </BotaoZoom>
          <span className="w-10 text-center text-xs font-medium tabular-nums text-suave">{Math.round(zoom * 100)}%</span>
          <BotaoZoom rotulo="Aproximar" aoClicar={() => aplicarZoom(nivel(1))} desativado={zoom === NIVEIS.at(-1)}>
            <ZoomIn className="size-4" aria-hidden />
          </BotaoZoom>
          <BotaoZoom rotulo="Ajustar à tela" aoClicar={() => { setZoom(1); setPos({ x: 0, y: 0 }); }} desativado={zoom === 1}>
            <Maximize className="size-4" aria-hidden />
          </BotaoZoom>
          {caixa && !modoRecorte && (
            <BotaoZoom rotulo="Ver destaque" aoClicar={verDestaque}>
              <Focus className="size-4" aria-hidden />
            </BotaoZoom>
          )}
        </div>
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
