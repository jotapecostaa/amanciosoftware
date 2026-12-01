/**
 * Visor da página do projeto de onde veio a informação.
 *
 * - A região da esquadria fica destacada (o resto escurece).
 * - Zoom: botões +/−, "Ajustar", Ctrl + roda do mouse, duplo clique; arrastar move.
 *   "Ver destaque" enquadra a esquadria.
 * - Modo recorte: a pessoa arrasta um retângulo para definir a imagem da esquadria.
 * - Régua (o método do orçamentista): arrasta sobre uma cota conhecida e diz quanto
 *   ela mede (escala da página); depois arrasta sobre a esquadria e o sistema faz a
 *   regra de três. A escala fica salva na página.
 */
import { Check, Crop, FileQuestion, Focus, Maximize, Ruler, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Miniatura } from "../../components/Miniatura";
import { Botao } from "../../components/ui/Botao";
import { CLASSE_ENTRADA_COMPACTA } from "../../components/ui/Campo";
import type { PaginaSalva } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import type { Caixa } from "../../lib/dominio/tipos";
import { mm } from "../../lib/formatos";
import { calcularEscala, distanciaPx, lerCota, medirComEscala } from "../../lib/regras/escala";
import type { LocalRegua } from "./edicao";

interface VisorPaginaProps {
  pagina: PaginaSalva | undefined;
  nomeArquivo: string;
  caixa?: Caixa;
  /** Texto do projeto que comprova o dado em foco. */
  trecho?: string;
  modoRecorte: boolean;
  aoDefinirCaixa: (caixa: Caixa) => void;
  aoSairDoRecorte: () => void;
  /** Leva a medida da régua para o item aberto. Ausente = nenhum item aberto. */
  aoMedir?: (eixo: "largura" | "altura", valorMm: number, local: LocalRegua) => void;
}

type Ponto = [number, number];

/** Estado da régua: calibrar (cota conhecida) ou medir (esquadria). */
interface Regua {
  etapa: "calibrar" | "medir";
  linha: [Ponto, Ponto] | null;
  cota: string;
  erro?: string;
}

const NIVEIS = [1, 1.5, 2, 3, 4];

/** Caixa 0–1000 → posição em % para o destaque. */
const posicao = ([y1, x1, y2, x2]: Caixa) => ({
  top: `${Math.min(y1, y2) / 10}%`,
  left: `${Math.min(x1, x2) / 10}%`,
  height: `${Math.abs(y2 - y1) / 10}%`,
  width: `${Math.abs(x2 - x1) / 10}%`,
});

function BotaoZoom({ rotulo, aoClicar, desativado, ativo, children }: { rotulo: string; aoClicar: () => void; desativado?: boolean; ativo?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      disabled={desativado}
      aria-label={rotulo}
      aria-pressed={ativo}
      title={rotulo}
      className={`grid size-10 place-items-center rounded-full transition-colors duration-150 disabled:opacity-40 ${ativo ? "bg-acao text-acao-texto" : "text-texto hover:bg-superficie-2"}`}
    >
      {children}
    </button>
  );
}

export function VisorPagina({ pagina, ...resto }: VisorPaginaProps) {
  if (!pagina) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-cartao border border-dashed border-linha px-6 py-16 text-center text-sm text-suave">
        <FileQuestion className="size-6" strokeWidth={1.5} aria-hidden />
        Este item não tem página de origem no projeto.
      </div>
    );
  }
  return <VisorComPagina pagina={pagina} {...resto} />;
}

function VisorComPagina({ pagina, nomeArquivo, caixa, trecho, modoRecorte, aoDefinirCaixa, aoSairDoRecorte, aoMedir }: VisorPaginaProps & { pagina: PaginaSalva }) {
  const moldura = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const inicioArrasto = useRef<Ponto | null>(null);
  const arrasto = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const [desenho, setDesenho] = useState<Caixa | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [regua, setRegua] = useState<Regua | null>(null);

  const comRegua = regua !== null && !modoRecorte;
  const desenhando = modoRecorte || comRegua;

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

  /** Ctrl/⌘ + roda: zoom no ponto do mouse. */
  const aoRodar = useEffectEvent((e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = moldura.current!.getBoundingClientRect();
    aplicarZoom(nivel(e.deltaY < 0 ? 1 : -1), e.clientX - r.left, e.clientY - r.top);
  });
  // Ouvinte nativo "não passivo": o onWheel do React é passivo e não consegue impedir
  // o navegador de aumentar o site inteiro junto.
  useEffect(() => {
    const m = moldura.current!;
    const ouvir = (e: WheelEvent) => aoRodar(e);
    m.addEventListener("wheel", ouvir, { passive: false });
    return () => m.removeEventListener("wheel", ouvir);
  }, []);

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
  const ponto = (e: PointerEvent): Ponto => {
    const r = area.current!.getBoundingClientRect();
    const lim = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
    return [lim(((e.clientY - r.top) / r.height) * 1000), lim(((e.clientX - r.left) / r.width) * 1000)];
  };

  const escala = pagina.escala;
  const abrirRegua = () => setRegua({ etapa: escala ? "medir" : "calibrar", linha: null, cota: "" });
  // "medir" só com a escala já salva na página (logo depois de salvar ela chega em instantes).
  const etapa = regua?.etapa === "medir" && escala ? "medir" : "calibrar";
  const pxDaLinha = regua?.linha ? distanciaPx(regua.linha[0], regua.linha[1], pagina) : 0;
  const medida = escala && etapa === "medir" && pxDaLinha > 0 ? medirComEscala(pxDaLinha, escala.mmPorPx) : null;
  const local = escala ? { arquivoId: pagina.arquivoId, pagina: pagina.numero, cotaMm: escala.cotaMm } : null;

  async function definirEscala() {
    if (!regua?.linha) return;
    const cotaMm = lerCota(regua.cota);
    const mmPorPx = cotaMm ? calcularEscala(cotaMm, pxDaLinha) : null;
    if (!cotaMm || !mmPorPx) {
      setRegua({ ...regua, erro: !cotaMm ? "Digite a medida da cota (ex.: 4,00 ou 4000)." : "Traço curto demais: arraste de uma ponta à outra da cota." });
      return;
    }
    await repo.salvarEscalaPagina(pagina.id, { mmPorPx, cotaMm, origem: "manual" });
    setRegua({ etapa: "medir", linha: null, cota: "" });
  }

  const destaque = modoRecorte ? desenho : comRegua ? null : caixa;
  const linha = comRegua ? regua.linha : null;

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">
          {nomeArquivo} · página {pagina.numero}
        </span>
        {modoRecorte && <span className="shrink-0 text-destaque">Arraste sobre o desenho</span>}
        {comRegua && <span className="shrink-0 text-destaque">{etapa === "calibrar" ? "Arraste sobre uma cota" : "Arraste sobre a esquadria"}</span>}
      </figcaption>

      <div className="relative">
        <div
          ref={moldura}
          className={`relative overflow-hidden rounded-cartao border border-linha bg-white ${zoom > 1 && !desenhando ? "cursor-grab active:cursor-grabbing" : ""} ${desenhando ? "cursor-crosshair" : ""} touch-none`}
          style={{ aspectRatio: `${pagina.largura} / ${pagina.altura}` }}
          onDoubleClick={(e) => {
            if (desenhando) return;
            const r = e.currentTarget.getBoundingClientRect();
            aplicarZoom(zoom > 1 ? 1 : 2, e.clientX - r.left, e.clientY - r.top);
          }}
          onPointerDown={(e) => {
            if (desenhando || zoom === 1) return;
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
            data-testid="area-pagina"
            className="absolute inset-0 origin-top-left transition-transform duration-200 ease-suave"
            style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})` }}
            onPointerDown={(e) => {
              if (!desenhando) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              const p = ponto(e);
              inicioArrasto.current = p;
              if (modoRecorte) setDesenho([...p, ...p] as Caixa);
              else setRegua((r) => r && { ...r, linha: [p, p], erro: undefined });
            }}
            onPointerMove={(e) => {
              const inicio = inicioArrasto.current;
              if (!desenhando || !inicio) return;
              const p = ponto(e);
              if (modoRecorte) setDesenho([...inicio, ...p] as Caixa);
              else setRegua((r) => r && { ...r, linha: [inicio, p] });
            }}
            onPointerUp={() => {
              inicioArrasto.current = null;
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
            {linha && (
              <svg aria-hidden viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
                <line
                  x1={linha[0][1]}
                  y1={linha[0][0]}
                  x2={linha[1][1]}
                  y2={linha[1][0]}
                  stroke={etapa === "calibrar" ? "#f5c76b" : "#18bc9c"}
                  strokeWidth={3}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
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
          {caixa && !desenhando && (
            <BotaoZoom rotulo="Ver destaque" aoClicar={verDestaque}>
              <Focus className="size-4" aria-hidden />
            </BotaoZoom>
          )}
          {!modoRecorte && (
            <BotaoZoom rotulo="Medir com a régua" ativo={comRegua} aoClicar={() => (comRegua ? setRegua(null) : abrirRegua())}>
              <Ruler className="size-4" aria-hidden />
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
      ) : comRegua ? (
        <div className="flex flex-col gap-3 rounded-cartao border border-linha bg-superficie p-4 text-sm" aria-live="polite">
          {etapa === "calibrar" || !escala || !local ? (
            <>
              <p>
                <span className="font-semibold">1. Escala.</span> Arraste de uma ponta à outra de uma cota conhecida (ex.: parede de 4,00 m). Use o zoom para acertar.
              </p>
              {regua.linha && (
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void definirEscala();
                  }}
                >
                  <label className="flex flex-col gap-1 text-xs text-suave">
                    Quanto mede essa cota?
                    <input
                      autoFocus
                      inputMode="decimal"
                      placeholder="4,00 ou 4000"
                      value={regua.cota}
                      onChange={(e) => setRegua({ ...regua, cota: e.target.value, erro: undefined })}
                      className={`${CLASSE_ENTRADA_COMPACTA} w-40 tabular-nums`}
                    />
                  </label>
                  <Botao type="submit" Icone={Check}>
                    Definir escala
                  </Botao>
                </form>
              )}
              {regua.erro && <p className="font-medium text-conferir">{regua.erro}</p>}
            </>
          ) : (
            <>
              <p>
                <span className="font-semibold">2. Medir.</span> Arraste sobre a esquadria (o vão na parede).{" "}
                <span className="text-suave">
                  Escala pela cota de {mm(escala.cotaMm)} mm{escala.origem === "ia" ? ", achada pela IA" : ""}.
                </span>
              </p>
              {medida !== null && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-2xl font-semibold tabular-nums">≈ {mm(medida)} mm</span>
                  {aoMedir ? (
                    <>
                      <Botao onClick={() => aoMedir("largura", medida, local)}>Usar como largura</Botao>
                      <Botao variante="secundario" onClick={() => aoMedir("altura", medida, local)}>
                        Usar como altura
                      </Botao>
                    </>
                  ) : (
                    <span className="text-suave">Abra um item para usar a medida.</span>
                  )}
                </div>
              )}
            </>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-3">
            {etapa === "medir" && (
              <Botao variante="fantasma" onClick={() => setRegua({ etapa: "calibrar", linha: null, cota: "" })}>
                Refazer escala
              </Botao>
            )}
            <Botao variante="fantasma" Icone={X} onClick={() => setRegua(null)}>
              Sair da régua
            </Botao>
          </div>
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
