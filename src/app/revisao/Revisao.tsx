/**
 * Tela de Revisão: o coração do Amancio Scan.
 *
 * Desktop: página do projeto à esquerda (trecho destacado, zoom), lista de
 * esquadrias à direita com o editor aberto no item selecionado.
 * Celular: abas "Itens | Página".
 * Barra de conferência mostra quantos itens já estão prontos; "Próximo a conferir"
 * leva direto ao que falta. Tirar da relação e remover têm "Desfazer".
 * "Analisar de novo" (com confirmação) apaga os itens e lê o projeto outra vez.
 */
import { FileText, Keyboard, ListChecks, Plus, RotateCw, ScanSearch } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useAviso } from "../../components/ui/Avisos";
import { Botao } from "../../components/ui/Botao";
import { Dialogo, DialogoConfirmar } from "../../components/ui/Dialogo";
import { Vazio } from "../../components/ui/Vazio";
import { banco } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { ROTULO_TIPO, type Caixa, type Esquadria, type Origem, type Tipo } from "../../lib/dominio/tipos";
import { recortar } from "../../lib/pdf/recortar";
import { DadosProjeto } from "../../components/DadosProjeto";
import { MEDIDAS_TIPICAS } from "../../data/medidasTipicas";
import { acrescentarCorrecao, AJUSTE_CORRECOES, novaCorrecao, type Correcao } from "../../lib/aprendizado";
import { mm } from "../../lib/formatos";
import { CONFIG_SUPREMA_PADRAO, lerConfigSuprema } from "../../lib/regras/configSuprema";
import type { MedidaTipica } from "../../lib/regras/estimativa";
import { medirNaPlanta, novoItemManual, type LocalRegua } from "./edicao";
import { EditorItem } from "./EditorItem";
import { contarParaConferir, filtrarItens, ordenarItens, proximoAConferir, type FiltroRevisao } from "./filtrar";
import { Filtros } from "./Filtros";
import { ListaItens } from "./ListaItens";
import { LISTA_ATALHOS, useAtalhos } from "./useAtalhos";
import { VisorPagina } from "./VisorPagina";

type Aba = "itens" | "pagina";

/** Origem que o visor mostra quando a pessoa não escolheu outra: imagem, medida ou código. */
const origemPadrao = (e: Esquadria): Origem | undefined => e.imagem.origem ?? e.medida.origem ?? e.codigo.origem;

const nomeDoItem = (e: Esquadria) => e.codigo.valor ?? "Item";

export function Revisao() {
  const { id = "" } = useParams();
  const { search } = useLocation();
  const navegar = useNavigate();
  const avisar = useAviso();
  // null = projeto não existe; undefined = ainda carregando.
  const projeto = useConsulta(async () => (await repo.lerProjeto(id)) ?? null, [id]);
  const itensBrutos = useConsulta(() => repo.listarItens(id), [id]);
  const paginas = useConsulta(() => repo.listarPaginas(id), [id]);
  const suprema = useConsulta(lerConfigSuprema, []) ?? CONFIG_SUPREMA_PADRAO;
  const tabelaMedidas = useConsulta(() => repo.lerAjuste<MedidaTipica[]>("regras.medidas", MEDIDAS_TIPICAS), []) ?? MEDIDAS_TIPICAS;

  const [filtro, setFiltro] = useState<FiltroRevisao>({ vista: "todos", busca: "" });
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<Aba>("itens");
  const [foco, setFoco] = useState<{ origem: Origem; trecho?: string } | null>(null);
  const [modoRecorte, setModoRecorte] = useState(false);
  const [ajuda, setAjuda] = useState(false);
  const [relerAberto, setRelerAberto] = useState(false);

  const todos = useMemo(() => ordenarItens(itensBrutos ?? []), [itensBrutos]);
  const visiveis = useMemo(() => filtrarItens(todos, filtro), [todos, filtro]);
  // Sem escolha da pessoa, o primeiro item visível fica selecionado.
  const selecionado = visiveis.find((e) => e.id === selecionadoId) ?? visiveis[0] ?? null;

  const salvar = (e: Esquadria) => repo.salvarItens(id, [e]);

  /** Salva a edição e, se ela corrigiu o modelo/tipo lido pela IA, guarda para as próximas análises. */
  async function salvarEdicao(e: Esquadria) {
    const antes = todos.find((x) => x.id === e.id);
    const correcao = antes ? novaCorrecao(antes, e) : null;
    await salvar(e);
    if (correcao) {
      await repo.gravarAjuste(AJUSTE_CORRECOES, acrescentarCorrecao(await repo.lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []), correcao));
      avisar({ texto: "Correção guardada: as próximas análises vão seguir esse jeito." });
    }
  }

  /** Seleciona um item e rola a lista até ele. */
  function selecionar(alvo: Esquadria | undefined | null, abrir = aberto) {
    if (!alvo) return;
    setSelecionadoId(alvo.id);
    setAberto(abrir);
    setFoco(null);
    setModoRecorte(false);
    requestAnimationFrame(() => document.getElementById(`item-${alvo.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  function irParaProximoAConferir() {
    const alvo = proximoAConferir(todos, selecionado?.id ?? null);
    if (!alvo) {
      avisar({ texto: "Nada a conferir. A relação está pronta." });
      return;
    }
    if (!visiveis.includes(alvo)) setFiltro({ vista: "todos", busca: "" });
    selecionar(alvo, true);
    setAba("itens");
  }

  /** Salva uma mudança grande (confirmar item, descartar recorte) com Desfazer. */
  async function salvarComDesfazer(antes: Esquadria, novo: Esquadria, texto: string) {
    await salvar(novo);
    avisar({ texto, acao: { rotulo: "Desfazer", executar: () => void salvar(antes) } });
  }

  async function alternarRelacao(e: Esquadria) {
    await salvar({ ...e, incluido: !e.incluido });
    avisar({
      texto: e.incluido ? `${nomeDoItem(e)} saiu da relação.` : `${nomeDoItem(e)} voltou para a relação.`,
      acao: { rotulo: "Desfazer", executar: () => void salvar(e) },
    });
  }

  /** Medida tirada com a régua no visor vai para o item aberto (com desfazer). */
  async function aplicarRegua(e: Esquadria, eixo: "largura" | "altura", valor: number, local: LocalRegua) {
    const novo = medirNaPlanta(e, eixo, valor, local, tabelaMedidas, suprema);
    if (!novo) {
      avisar({ texto: `${nomeDoItem(e)} ainda não tem medida: meça a largura primeiro (ou a altura padrão do tipo em Ajustes).` });
      return;
    }
    await salvar(novo);
    avisar({
      texto: `${nomeDoItem(e)}: ${eixo} ${mm(valor)} mm pela régua.`,
      acao: { rotulo: "Desfazer", executar: () => void salvar(e) },
    });
  }

  async function remover(e: Esquadria) {
    await repo.removerItem(e.id);
    avisar({ texto: `${nomeDoItem(e)} removido.`, acao: { rotulo: "Desfazer", executar: () => void salvar(e) } });
  }

  async function alternarCategoria(tipo: Tipo, incluir: boolean) {
    const antes = todos.filter((e) => e.tipo.valor === tipo);
    await banco.itens.bulkPut(antes.map((e) => ({ ...e, incluido: incluir })));
    avisar({
      texto: `${ROTULO_TIPO[tipo]}: ${incluir ? "de volta na relação" : "fora da relação"}.`,
      acao: { rotulo: "Desfazer", executar: () => void banco.itens.bulkPut(antes) },
    });
  }

  useAtalhos({
    proximo: () => selecionar(visiveis[(selecionado ? visiveis.indexOf(selecionado) : -1) + 1]),
    anterior: () => selecionar(visiveis[Math.max(0, (selecionado ? visiveis.indexOf(selecionado) : 0) - 1)]),
    proximoAConferir: irParaProximoAConferir,
    abrir: () => selecionado && setAberto(true),
    alternarRelacao: () => selecionado && void alternarRelacao(selecionado),
    fechar: () => setAberto(false),
    ajuda: () => setAjuda(true),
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

  const naRelacao = todos.filter((e) => e.incluido);
  const paraConferir = contarParaConferir(todos);
  const prontos = naRelacao.length - paraConferir;
  const fracao = naRelacao.length ? prontos / naRelacao.length : 0;
  const origemVisor = foco?.origem ?? (selecionado ? origemPadrao(selecionado) : undefined);
  const paginaVisor = paginas?.find((p) => origemVisor && p.arquivoId === origemVisor.arquivoId && p.numero === origemVisor.pagina);
  const nomeArquivo = projeto.arquivos.find((a) => a.id === origemVisor?.arquivoId)?.nome ?? "";
  const origemImagem = selecionado?.imagem.origem;
  const caixaVisor =
    origemImagem?.caixa && paginaVisor && origemImagem.pagina === paginaVisor.numero && origemImagem.arquivoId === paginaVisor.arquivoId ? origemImagem.caixa : undefined;

  async function definirRecorte(caixa: Caixa) {
    if (!selecionado || !paginaVisor) return;
    const recorte = await recortar(paginaVisor.imagem, caixa);
    await salvar({
      ...selecionado,
      imagem: { tipo: "projeto", origem: { arquivoId: paginaVisor.arquivoId, pagina: paginaVisor.numero, caixa }, recorte },
      editadoPorPessoa: true,
    });
    setModoRecorte(false);
    avisar({ texto: "Recorte salvo." });
  }

  async function adicionarItem() {
    const novo = novoItemManual(id);
    await salvar(novo);
    setFiltro({ vista: "todos", busca: "" });
    setSelecionadoId(novo.id);
    setAberto(true);
    setAba("itens");
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-medium tracking-tight">Revisão</h1>
          <DadosProjeto projeto={projeto} />
          {/* Barra de conferência */}
          <div className="mt-4 max-w-md">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span>
                <span className="font-semibold tabular-nums">{naRelacao.length} na relação</span>
                <span className={`ml-3 tabular-nums ${paraConferir ? "font-medium text-estimado" : "text-confirmado"}`}>
                  {paraConferir ? `${paraConferir} para conferir` : "tudo conferido"}
                </span>
              </span>
              <span className="text-xs text-suave tabular-nums">
                {prontos} de {naRelacao.length} prontos
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-superficie-2" role="progressbar" aria-label="Itens conferidos" aria-valuenow={prontos} aria-valuemin={0} aria-valuemax={naRelacao.length}>
              <div className="h-full rounded-full bg-acao transition-[width] duration-500 ease-suave" style={{ width: `${fracao * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao variante="secundario" Icone={ScanSearch} onClick={irParaProximoAConferir} disabled={paraConferir === 0} title="Atalho: N">
            Próximo a conferir
          </Botao>
          <Botao variante="secundario" Icone={Plus} onClick={adicionarItem}>
            Adicionar item
          </Botao>
          <Botao variante="fantasma" Icone={RotateCw} onClick={() => setRelerAberto(true)}>
            Analisar de novo
          </Botao>
          <Botao Icone={ListChecks} para={`/projeto/${id}/relacao${search}`} disabled={naRelacao.length === 0}>
            Gerar relação
          </Botao>
        </div>
      </header>

      <div className="mt-6 flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Filtros itens={todos} filtro={filtro} aoMudarFiltro={setFiltro} aoAlternarCategoria={alternarCategoria} />
        </div>
        <button
          type="button"
          onClick={() => setAjuda(true)}
          className="hidden h-11 shrink-0 items-center gap-2 rounded-full border border-linha bg-superficie px-4 text-sm font-medium text-suave transition-colors hover:text-texto lg:flex"
        >
          <Keyboard className="size-4" aria-hidden /> Atalhos <kbd className="rounded bg-superficie-2 px-1.5 text-xs">?</kbd>
        </button>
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
        <div className={`lg:sticky lg:top-20 ${aba === "pagina" ? "" : "max-lg:hidden"}`}>
          <VisorPagina
            key={paginaVisor?.id ?? "sem-pagina"}
            pagina={paginaVisor}
            nomeArquivo={nomeArquivo}
            caixa={caixaVisor}
            trecho={foco?.trecho}
            modoRecorte={modoRecorte}
            aoDefinirCaixa={definirRecorte}
            aoSairDoRecorte={() => setModoRecorte(false)}
            aoMedir={selecionado && aberto ? (eixo, valor, local) => void aplicarRegua(selecionado, eixo, valor, local) : undefined}
          />
        </div>

        <div className={aba === "itens" ? "" : "max-lg:hidden"}>
          {visiveis.length === 0 ? (
            <Vazio Icone={ListChecks} titulo="Nada nesta vista" texto="Mude o filtro ou a busca para ver os itens." />
          ) : (
            <ListaItens
              itens={visiveis}
              selecionadoId={selecionado?.id ?? null}
              aberto={aberto}
              aoClicar={(itemId) => {
                if (itemId === selecionado?.id) {
                  setAberto((v) => !v);
                  setFoco(null);
                  setModoRecorte(false);
                } else selecionar(visiveis.find((e) => e.id === itemId), true);
              }}
              editor={(e) => (
                <EditorItem
                  item={e}
                  suprema={suprema}
                  aoSalvar={(e) => void salvarEdicao(e)}
                  aoSalvarComDesfazer={(novo, texto) => void salvarComDesfazer(e, novo, texto)}
                  aoFocarOrigem={(origem, trecho) => {
                    setFoco({ origem, trecho });
                    setAba("pagina");
                  }}
                  aoAjustarRecorte={() => {
                    setFoco(null);
                    setModoRecorte(true);
                    setAba("pagina");
                  }}
                  aoAlternarRelacao={() => void alternarRelacao(e)}
                  aoRemover={() => void remover(e)}
                />
              )}
            />
          )}
        </div>
      </div>

      <DialogoConfirmar
        aberto={relerAberto}
        titulo="Analisar o projeto de novo?"
        rotuloConfirmar="Apagar itens e ler de novo"
        aoFechar={() => setRelerAberto(false)}
        aoConfirmar={async () => {
          await repo.recomecarAnalise(id);
          setRelerAberto(false);
          navegar(`/projeto/${id}/analise${search}`);
        }}
      >
        Os {todos.length} itens e as edições feitas aqui serão apagados, e o Gemini lê o projeto inteiro outra vez (gasta a cota do dia). A escala da régua e o que o sistema aprendeu ficam.
      </DialogoConfirmar>

      <Dialogo aberto={ajuda} titulo="Atalhos do teclado" aoFechar={() => setAjuda(false)}>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
          {LISTA_ATALHOS.map(([tecla, acao]) => (
            <div key={tecla} className="contents">
              <dt>
                <kbd className="inline-flex min-w-8 justify-center rounded-md border border-linha bg-superficie-2 px-2 py-0.5 text-xs font-semibold text-texto">{tecla}</kbd>
              </dt>
              <dd className="text-texto">{acao}</dd>
            </div>
          ))}
        </dl>
      </Dialogo>
    </section>
  );
}

export { Revisao as Component };
