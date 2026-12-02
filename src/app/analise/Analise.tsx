/**
 * Tela de Análise: roda a leitura do projeto etapa por etapa e mostra o
 * progresso. Estados: rodando (com Parar), parada pela pessoa, sem chave, limite
 * diário (continuar depois), erro (tentar de novo) e concluído (abre a revisão sozinha).
 *
 * Momento visual: uma linha de "scan" varre as páginas enquanto a IA lê.
 * A barra só anda quando uma parte termina: a tela mostra há quanto tempo espera o Google.
 */
import { CircleStop, Clock, Crop, FileSearch, KeyRound, ListChecks, RotateCw, ScanText, TriangleAlert, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { Miniatura } from "../../components/Miniatura";
import { Botao } from "../../components/ui/Botao";
import { Vazio } from "../../components/ui/Vazio";
import type { EtapaAnalise, Progresso } from "../../lib/analise/analisador";
import { executarAnalise, type ResultadoExecucao } from "../../lib/analise/executar";
import * as repo from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { duracao, plural } from "../../lib/formatos";
import { explicarErroGemini } from "../../lib/analise/errosGemini";
import { CotaGemini } from "../ajustes/CotaGemini";
import { acompanharAnalise, pararAnalise } from "./acompanhar";
import { obterAnalisador } from "./obterAnalisador";

type Estado = "rodando" | "parada" | "sem_chave" | "limite" | "erro";

const ETAPAS: { id: EtapaAnalise; rotulo: string; Icone: LucideIcon }[] = [
  { id: "mapa", rotulo: "Mapa das páginas", Icone: FileSearch },
  { id: "extracao", rotulo: "Esquadrias de alumínio", Icone: ScanText },
  { id: "imagens", rotulo: "Desenhos recortados", Icone: Crop },
  { id: "regras", rotulo: "Medidas e linha Suprema", Icone: ListChecks },
];

/** Roda a análise (ou sem chave, avisa). O acompanhar garante uma execução por projeto. */
const rodarAnalise =
  (projetoId: string, busca: string) =>
  async (aoProgresso: (p: Progresso) => void, aoTrocarModelo: (modelo: string) => void, sinal: AbortSignal): Promise<ResultadoExecucao | "sem_chave"> => {
    const analisador = await obterAnalisador(busca, aoTrocarModelo);
    if (!analisador) return "sem_chave";
    return executarAnalise(projetoId, analisador, aoProgresso, { sinal });
  };

export function Analise() {
  const { id = "" } = useParams();
  const { search } = useLocation();
  const navegar = useNavigate();
  const [estado, setEstado] = useState<Estado>("rodando");
  const [progresso, setProgresso] = useState<Progresso>({ etapa: "mapa", concluido: 0, total: 1, mensagem: "Preparando" });
  const [rodada, setRodada] = useState(0);
  const [mensagemErro, setMensagemErro] = useState("");
  /** Modelo reserva que leu parte do projeto (o escolhido estava lotado). */
  const [reserva, setReserva] = useState<string | null>(null);
  /** Quando chegou o último progresso, e o relógio da tela (para "esperando há 2 min"). */
  const [desde, setDesde] = useState(() => Date.now());
  const [agora, setAgora] = useState(() => Date.now());

  /** Roda a análise de novo (continuar depois do limite ou tentar após erro). */
  function retomar() {
    setEstado("rodando");
    setRodada((r) => r + 1);
  }

  const paginas = useConsulta(() => repo.listarPaginas(id), [id]);
  const itens = useConsulta(() => repo.listarItens(id), [id]);

  useEffect(() => {
    let ativo = true;
    const ouvinte = {
      progresso: (p: Progresso) => {
        setProgresso(p);
        setDesde(Date.now());
      },
      reserva: setReserva,
    };
    const { promessa, parar } = acompanharAnalise(id, rodarAnalise(id, search), ouvinte);
    promessa
      .then((r) => {
        if (!ativo) return;
        if (r === "concluido") navegar(`/projeto/${id}/revisao${search}`, { replace: true });
        else setEstado(r === "sem_chave" ? "sem_chave" : "limite");
      })
      .catch((e: unknown) => {
        if (!ativo) return;
        if ((e as Error)?.name === "AbortError") {
          setEstado("parada");
          return;
        }
        console.error(e);
        const { texto, detalhe } = explicarErroGemini(e);
        setMensagemErro(detalhe ? `${texto} (Google: ${detalhe})` : texto);
        setEstado("erro");
      });
    return () => {
      ativo = false;
      parar();
    };
  }, [id, search, navegar, rodada]);

  useEffect(() => {
    if (estado !== "rodando") return;
    const relogio = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(relogio);
  }, [estado]);

  if (estado === "sem_chave") {
    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <Vazio
          Icone={KeyRound}
          titulo="Falta a chave do Gemini"
          texto="A leitura dos projetos usa o Gemini do Google, no plano grátis. Crie a chave uma vez e cole em Ajustes."
          acao={<Botao para="/ajustes">Cadastrar chave grátis</Botao>}
        />
      </section>
    );
  }

  const indiceAtual = ETAPAS.findIndex((e) => e.id === progresso.etapa);
  const fracao = Math.min(1, (indiceAtual + (progresso.total ? progresso.concluido / progresso.total : 0)) / ETAPAS.length);
  const totalItens = itens?.filter((e) => e.codigo.valor).length ?? 0;

  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:py-14">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-medium tracking-tight">
            {estado === "limite" || estado === "parada" ? "Análise pausada" : estado === "erro" ? "A análise parou" : "Lendo o projeto"}
          </h1>
          <p className="mt-2 text-suave" aria-live="polite">
            {estado === "rodando"
              ? `${progresso.mensagem}…${agora - desde > 15_000 ? ` Esperando o Google há ${duracao(agora - desde)}.` : ""}`
              : estado === "limite"
                ? "Limite diário do Gemini grátis atingido. O que já foi lido está salvo."
                : estado === "parada"
                  ? "Você parou a leitura. O que já foi lido está salvo."
                  : mensagemErro}
          </p>
        </div>

        {/* Páginas com a linha de varredura */}
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] items-start gap-3 lg:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]" aria-label="Páginas do projeto">
          {(paginas ?? []).slice(0, 12).map((p) => (
            <li key={p.id} className="relative overflow-hidden rounded-lg border border-linha bg-white">
              <Miniatura blob={p.imagem} alt={`Página ${p.numero}`} style={{ aspectRatio: `${p.largura} / ${p.altura}` }} className="w-full object-contain" />
              {estado === "rodando" && <span aria-hidden className="varredura" />}
            </li>
          ))}
        </ul>
      </div>

      <aside className="flex flex-col gap-6 rounded-cartao border border-linha bg-superficie p-6 shadow-cartao lg:self-start">
        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-suave">Progresso</span>
            <span className="text-sm font-semibold tabular-nums">{Math.round(fracao * 100)}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-superficie-2" role="progressbar" aria-valuenow={Math.round(fracao * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da análise">
            <div className="h-full rounded-full bg-acao transition-[width] duration-500 ease-suave" style={{ width: `${fracao * 100}%` }} />
          </div>
        </div>

        <ol className="flex flex-col gap-3">
          {ETAPAS.map(({ id: etapa, rotulo, Icone }, i) => {
            const feito = i < indiceAtual;
            const atual = i === indiceAtual;
            return (
              <li key={etapa} className={`flex items-center gap-3 text-sm ${feito || atual ? "text-texto" : "text-suave"}`}>
                <span className={`grid size-8 place-items-center rounded-full ${feito ? "bg-confirmado-fundo text-confirmado" : atual ? "bg-superficie-2 text-destaque" : "bg-superficie-2"}`}>
                  <Icone className={`size-4 ${atual && estado === "rodando" ? "animate-pulse" : ""}`} strokeWidth={1.75} aria-hidden />
                </span>
                <span className={atual ? "font-semibold" : ""}>{rotulo}</span>
                {atual && progresso.total > 1 && (
                  <span className="ml-auto tabular-nums text-suave">
                    {progresso.concluido}/{progresso.total}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {reserva && (
          <p className="flex items-start gap-2 rounded-xl bg-estimado-fundo px-3 py-2 text-sm text-estimado">
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
            O modelo escolhido estava lotado; parte foi lida pelo {reserva} (mesmo nível). Confira na revisão como sempre.
          </p>
        )}

        <CotaGemini />

        <p className="border-t border-linha pt-4 text-sm">
          <span className="font-semibold tabular-nums">{plural(totalItens, "esquadria")}</span>{" "}
          <span className="text-suave">{totalItens === 1 ? "encontrada" : "encontradas"} até agora</span>
        </p>

        {estado === "rodando" && agora - desde > 15_000 && (
          <p className="text-sm text-suave">A barra anda quando uma parte termina. Cada parte (até 10 páginas) pode levar alguns minutos; o que termina fica salvo.</p>
        )}
        {estado === "rodando" && (
          <Botao variante="secundario" Icone={CircleStop} onClick={() => pararAnalise(id)} title="Para de consultar o Gemini (economiza a cota). Dá para continuar depois.">
            Parar análise
          </Botao>
        )}
        {(estado === "limite" || estado === "parada") && (
          <div className="flex flex-col gap-3">
            {estado === "limite" && (
              <p className="flex items-start gap-2 text-sm text-suave">
                <Clock className="mt-0.5 size-4 shrink-0 text-estimado" aria-hidden />
                A cota grátis renova todo dia. Volte depois e continue de onde parou.
              </p>
            )}
            <Botao Icone={RotateCw} onClick={retomar}>
              Continuar análise
            </Botao>
            {totalItens > 0 && (
              <Botao variante="secundario" para={`/projeto/${id}/revisao${search}`}>
                Revisar o que já foi lido
              </Botao>
            )}
          </div>
        )}
        {estado === "erro" && (
          <div className="flex flex-col gap-3">
            <p className="flex items-start gap-2 text-sm text-conferir">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {mensagemErro}
            </p>
            <div className="flex flex-wrap gap-2">
              <Botao Icone={RotateCw} onClick={retomar}>
                Tentar de novo
              </Botao>
              <Botao variante="secundario" para="/ajustes">
                Abrir Ajustes
              </Botao>
            </div>
          </div>
        )}
      </aside>
    </section>
  );
}

export { Analise as Component };
