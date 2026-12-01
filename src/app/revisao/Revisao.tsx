/**
 * Tela de Revisão: o coração do Amancio Scan.
 *
 * Desktop: página do projeto à esquerda (com o trecho destacado), lista de
 * esquadrias à direita com o editor aberto no item selecionado.
 * Celular: abas "Itens | Página".
 * Atalhos: J/K navegam, E abre o editor, X tira/põe na relação, Esc fecha.
 */
import { FileText, ListChecks, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router";
import { Botao } from "../../components/ui/Botao";
import { DialogoConfirmar } from "../../components/ui/Dialogo";
import { Vazio } from "../../components/ui/Vazio";
import { REGRAS_SUPREMA } from "../../data/regrasSuprema";
import { banco } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import type { Caixa, Esquadria, Origem, Tipo } from "../../lib/dominio/tipos";
import { recortar } from "../../lib/pdf/recortar";
import type { RegraSuprema } from "../../lib/regras/suprema";
import { novoItemManual } from "./edicao";
import { EditorItem } from "./EditorItem";
import { contarParaConferir, filtrarItens, ordenarItens, type FiltroRevisao } from "./filtrar";
import { Filtros } from "./Filtros";
import { ListaItens } from "./ListaItens";
import { VisorPagina } from "./VisorPagina";

type Aba = "itens" | "pagina";

/** Origem que o visor mostra quando a pessoa não escolheu outra: imagem, medida ou código. */
const origemPadrao = (e: Esquadria): Origem | undefined => e.imagem.origem ?? e.medida.origem ?? e.codigo.origem;

const ehCampoDeTexto = (alvo: EventTarget | null) =>
  alvo instanceof HTMLElement && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName));

export function Revisao() {
  const { id = "" } = useParams();
  const { search } = useLocation();
  // null = projeto não existe; undefined = ainda carregando.
  const projeto = useConsulta(async () => (await repo.lerProjeto(id)) ?? null, [id]);
  const itensBrutos = useConsulta(() => repo.listarItens(id), [id]);
  const paginas = useConsulta(() => repo.listarPaginas(id), [id]);
  const regras = useConsulta(() => repo.lerAjuste<RegraSuprema[]>("regras.suprema", REGRAS_SUPREMA), []) ?? REGRAS_SUPREMA;

  const [filtro, setFiltro] = useState<FiltroRevisao>({ vista: "todos", busca: "" });
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<Aba>("itens");
  const [foco, setFoco] = useState<{ origem: Origem; trecho?: string } | null>(null);
  const [modoRecorte, setModoRecorte] = useState(false);
  const [removendo, setRemovendo] = useState<Esquadria | null>(null);

  const todos = useMemo(() => ordenarItens(itensBrutos ?? []), [itensBrutos]);
  const visiveis = useMemo(() => filtrarItens(todos, filtro), [todos, filtro]);
  // Sem escolha da pessoa, o primeiro item visível fica selecionado.
  const selecionado = visiveis.find((e) => e.id === selecionadoId) ?? visiveis[0] ?? null;

  const salvar = (e: Esquadria) => repo.salvarItens(id, [e]);

  // Atalhos de teclado (fora de campos de texto).
  useEffect(() => {
    function tecla(ev: KeyboardEvent) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ehCampoDeTexto(ev.target)) return;
      const i = selecionado ? visiveis.indexOf(selecionado) : -1;
      const ir = (j: number) => {
        const alvo = visiveis[Math.max(0, Math.min(visiveis.length - 1, j))];
        if (!alvo) return;
        setSelecionadoId(alvo.id);
        setFoco(null);
        document.getElementById(`item-${alvo.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      };
      const t = ev.key.toLowerCase();
      if (t === "j") ir(i + 1);
      else if (t === "k") ir(i - 1);
      else if (t === "e" && selecionado) setAberto(true);
      else if (t === "x" && selecionado) void salvar({ ...selecionado, incluido: !selecionado.incluido });
      else if (ev.key === "Escape") setAberto(false);
      else return;
      ev.preventDefault();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  if (projeto === undefined || itensBrutos === undefined) {
    return <div className="mx-auto mt-10 h-64 max-w-6xl animate-pulse rounded-cartao bg-superficie-2" aria-label="Carregando" />;
  }
  if (projeto === null) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <Vazio Icone={FileText} titulo="Projeto não encontrado" texto="Ele pode ter sido excluído deste computador." acao={<Botao para="/">Voltar ao início</Botao>} />
      </section>
    );
  }

  const naRelacao = todos.filter((e) => e.incluido).length;
  const paraConferir = contarParaConferir(todos);
  const origemVisor = foco?.origem ?? (selecionado ? origemPadrao(selecionado) : undefined);
  const paginaVisor = paginas?.find((p) => origemVisor && p.arquivoId === origemVisor.arquivoId && p.numero === origemVisor.pagina);
  const nomeArquivo = projeto.arquivos.find((a) => a.id === origemVisor?.arquivoId)?.nome ?? "";
  const caixaVisor =
    selecionado?.imagem.origem?.caixa && paginaVisor && selecionado.imagem.origem.pagina === paginaVisor.numero && selecionado.imagem.origem.arquivoId === paginaVisor.arquivoId
      ? selecionado.imagem.origem.caixa
      : undefined;

  async function definirRecorte(caixa: Caixa) {
    if (!selecionado || !paginaVisor) return;
    const recorte = await recortar(paginaVisor.imagem, caixa);
    await salvar({
      ...selecionado,
      imagem: { tipo: "projeto", origem: { arquivoId: paginaVisor.arquivoId, pagina: paginaVisor.numero, caixa }, recorte },
      editadoPorPessoa: true,
    });
    setModoRecorte(false);
  }

  async function alternarCategoria(tipo: Tipo, incluir: boolean) {
    const doTipo = todos.filter((e) => e.tipo.valor === tipo).map((e) => ({ ...e, incluido: incluir }));
    await banco.itens.bulkPut(doTipo);
  }

  async function adicionarItem() {
    const novo = novoItemManual(id);
    await salvar(novo);
    setFiltro({ vista: "todos", busca: "" });
    setSelecionadoId(novo.id);
    setAberto(true);
    setAba("itens");
  }

  const visor = (
    <VisorPagina
      pagina={paginaVisor}
      nomeArquivo={nomeArquivo}
      caixa={caixaVisor}
      trecho={foco?.trecho}
      modoRecorte={modoRecorte}
      aoDefinirCaixa={definirRecorte}
      aoSairDoRecorte={() => setModoRecorte(false)}
    />
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-medium tracking-tight">Revisão</h1>
          <p className="mt-1 truncate text-suave">
            {projeto.cliente} · Orçamento {projeto.numeroOrcamento}
          </p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="font-semibold tabular-nums">{naRelacao} na relação</span>
            <span className={`tabular-nums ${paraConferir ? "font-medium text-estimado" : "text-suave"}`}>{paraConferir} para conferir</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao variante="secundario" Icone={Plus} onClick={adicionarItem}>
            Adicionar item
          </Botao>
          <Botao Icone={ListChecks} para={`/projeto/${id}/relacao${search}`} disabled={naRelacao === 0}>
            Gerar relação
          </Botao>
        </div>
      </header>

      <div className="mt-6">
        <Filtros itens={todos} filtro={filtro} aoMudarFiltro={setFiltro} aoAlternarCategoria={alternarCategoria} />
      </div>

      {/* Abas só no celular/tablet */}
      <div role="tablist" aria-label="Revisão" className="mt-6 flex rounded-full border border-linha bg-superficie p-1 lg:hidden">
        {(["itens", "pagina"] as const).map((a) => (
          <button
            key={a}
            role="tab"
            type="button"
            aria-selected={aba === a}
            onClick={() => setAba(a)}
            className={`min-h-11 flex-1 rounded-full text-sm font-medium transition-colors ${aba === a ? "bg-superficie-2 text-texto" : "text-suave"}`}
          >
            {a === "itens" ? "Itens" : "Página"}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className={`lg:sticky lg:top-20 ${aba === "pagina" ? "" : "max-lg:hidden"}`}>{visor}</div>

        <div className={aba === "itens" ? "" : "max-lg:hidden"}>
          {visiveis.length === 0 ? (
            <Vazio Icone={ListChecks} titulo="Nada nesta vista" texto="Mude o filtro ou a busca para ver os itens." />
          ) : (
            <ListaItens
              itens={visiveis}
              selecionadoId={selecionado?.id ?? null}
              aberto={aberto}
              aoClicar={(itemId) => {
                setFoco(null);
                setModoRecorte(false);
                if (itemId === selecionado?.id) setAberto((v) => !v);
                else {
                  setSelecionadoId(itemId);
                  setAberto(true);
                }
              }}
              editor={(e) => (
                <EditorItem
                  item={e}
                  regras={regras}
                  aoSalvar={salvar}
                  aoFocarOrigem={(origem, trecho) => {
                    setFoco({ origem, trecho });
                    setAba("pagina");
                  }}
                  aoAjustarRecorte={() => {
                    setFoco(null);
                    setModoRecorte(true);
                    setAba("pagina");
                  }}
                  aoRemover={() => setRemovendo(e)}
                />
              )}
            />
          )}
        </div>
      </div>

      <DialogoConfirmar
        aberto={removendo !== null}
        titulo="Remover este item?"
        rotuloConfirmar="Remover"
        aoFechar={() => setRemovendo(null)}
        aoConfirmar={async () => {
          if (removendo) await repo.removerItem(removendo.id);
          setRemovendo(null);
        }}
      >
        {removendo?.codigo.valor ?? "O item"} sai da revisão e da relação. Para só tirar da relação, use “Tirar da relação”.
      </DialogoConfirmar>
    </section>
  );
}

export { Revisao as Component };
