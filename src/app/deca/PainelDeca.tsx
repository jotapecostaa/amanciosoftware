/**
 * Painel do Deca, o assistente de apoio: conversa ao lado da tela (celular: tela
 * cheia). Vê o projeto aberto, muda itens quando a pessoa pede (cada mudança com
 * Desfazer) e guarda o que ela conta na memória.
 *
 * Fica montado o tempo todo (só some com `hidden`), então a conversa e os
 * "Desfazer" continuam ali ao fechar e abrir de novo.
 * Enquanto pensa: mostra o que está acontecendo (Google lotado, Gemini no lugar do
 * Groq) e tem "Parar".
 */
import { Check, CircleStop, KeyRound, RotateCcw, SendHorizontal, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocation } from "react-router";
import { Botao } from "../../components/ui/Botao";
import { explicarErroGemini } from "../../lib/analise/errosGemini";
import { lerAjuste } from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { AJUSTE_CHAVE, modoDemonstracao } from "../analise/obterAnalisador";
import type { Desfazer } from "./acoes";
import { desfazer, lerConversa, limparConversa, registrarPergunta, responder, type MensagemDeca } from "./conversa";
import { AJUSTE_CHAVE_GROQ, obterConversador } from "./conversador";
import { CorpoDeca, RostoDeca } from "./Mascote";

interface Props {
  aberto: boolean;
  aoFechar: () => void;
  projetoId: string | null;
  /** Nome da tela atual, para o Deca saber onde a pessoa está. */
  tela: string;
}

const SUGESTOES_PROJETO = ["O que falta conferir neste projeto?", "Quais itens não passam na Suprema?", "Lembra que nesse cliente o vidro é sempre laminado"];
const SUGESTOES_GERAIS = ["Como meço uma janela com a régua?", "O que significam as cores da Suprema?", "Lembra que janela de banheiro aqui é maxim-ar"];

/** Texto do erro para a pessoa (erro do Google explicado; erro nosso, a própria mensagem). */
function textoDoErro(e: unknown): string {
  if (e instanceof Error && !("status" in e) && !/fetch|network/i.test(e.message)) return e.message;
  const { texto, detalhe } = explicarErroGemini(e);
  return detalhe ? `${texto} (Google: ${detalhe})` : texto;
}

function Resultado({ ok, texto, podeDesfazer, desfeito, aoDesfazer }: { ok: boolean; texto: string; podeDesfazer: boolean; desfeito: boolean; aoDesfazer: () => void }) {
  const Icone = ok ? Check : TriangleAlert;
  return (
    <li className={`flex items-center gap-2 rounded-xl border border-linha bg-fundo py-1.5 pr-1.5 pl-3 text-xs ${desfeito ? "opacity-60" : ""}`}>
      <Icone className={`size-3.5 shrink-0 ${ok ? "text-confirmado" : "text-estimado"}`} aria-hidden />
      <span className={`flex-1 py-1 ${desfeito ? "line-through" : ""}`}>{texto}</span>
      {desfeito ? (
        <span className="px-2 text-suave">Desfeito</span>
      ) : (
        podeDesfazer && (
          <button type="button" onClick={aoDesfazer} className="min-h-8 rounded-full px-3 font-semibold text-acao hover:bg-superficie-2">
            Desfazer
          </button>
        )
      )}
    </li>
  );
}

export function PainelDeca({ aberto, aoFechar, projetoId, tela }: Props) {
  const { search } = useLocation();
  const tituloId = useId();
  const campoId = useId();
  // Cada projeto tem a sua conversa; sem projeto aberto, a conversa geral.
  const mensagens = useConsulta(() => lerConversa(projetoId), [projetoId]) ?? [];
  const temChave = useConsulta(
    async () => modoDemonstracao(search) || !!(await lerAjuste<string>(AJUSTE_CHAVE, "")).trim() || !!(await lerAjuste<string>(AJUSTE_CHAVE_GROQ, "")).trim(),
    [search],
  );

  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  /** O que está acontecendo enquanto pensa (Google lotado, Gemini no lugar do Groq). */
  const [aviso, setAviso] = useState<string | null>(null);
  const parar = useRef<AbortController | null>(null);
  /** id da resposta → como desfazer cada ação dela (só nesta sessão). */
  const [desfazeres, setDesfazeres] = useState<Record<string, (Desfazer | undefined)[]>>({});
  const [desfeitos, setDesfeitos] = useState<Set<string>>(new Set());

  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (aberto) campo.current?.focus();
  }, [aberto]);

  // Nova mensagem (ou "pensando"): rola até o fim.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: "smooth" });
  }, [mensagens.length, pensando, erro, aberto]);

  async function pedirResposta() {
    setErro(null);
    setPensando(true);
    const controle = new AbortController();
    parar.current = controle;
    try {
      const conversador = await obterConversador(search);
      if (!conversador) throw new Error("Falta a chave grátis do Gemini em Ajustes.");
      const r = await responder({ conversador, projetoId, tela, sinal: controle.signal, aoAviso: setAviso });
      setDesfazeres((d) => ({ ...d, [r.id]: r.desfazer }));
    } catch (e) {
      setErro(controle.signal.aborted ? "Parado. Mande de novo quando quiser." : textoDoErro(e));
    } finally {
      parar.current = null;
      setPensando(false);
      setAviso(null);
    }
  }

  async function enviar(pergunta: string) {
    const limpo = pergunta.trim();
    if (!limpo || pensando) return;
    setTexto("");
    await registrarPergunta(limpo, projetoId);
    await pedirResposta();
  }

  function aoEnviar(ev: FormEvent) {
    ev.preventDefault();
    void enviar(texto);
  }

  function aoTeclar(ev: KeyboardEvent<HTMLTextAreaElement>) {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing) {
      ev.preventDefault();
      void enviar(texto);
    }
  }

  async function desfazerAcao(msgId: string, i: number) {
    const d = desfazeres[msgId]?.[i];
    if (!d) return;
    if (!(await desfazer(d))) {
      setErro("Esse item foi apagado; não há o que desfazer.");
      return;
    }
    setDesfeitos((s) => new Set(s).add(`${msgId}:${i}`));
  }

  async function novaConversa() {
    await limparConversa(projetoId);
    setDesfazeres({});
    setDesfeitos(new Set());
    setErro(null);
    campo.current?.focus();
  }

  const sugestoes = projetoId ? SUGESTOES_PROJETO : SUGESTOES_GERAIS;
  const ultimaEhPessoa = mensagens.at(-1)?.autor === "pessoa";

  return (
    <aside
      id="painel-deca"
      role="dialog"
      aria-modal="false"
      aria-labelledby={tituloId}
      hidden={!aberto}
      onKeyDown={(ev) => ev.key === "Escape" && aoFechar()}
      className="fixed inset-0 z-50 flex flex-col bg-superficie pb-[env(safe-area-inset-bottom)] shadow-cartao transition-[opacity,translate] duration-300 ease-suave starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none sm:inset-auto sm:top-20 sm:right-4 sm:bottom-4 sm:w-[25rem] sm:rounded-cartao sm:border sm:border-linha"
    >
      <header className="flex items-center gap-3 border-b border-linha py-3 pr-2 pl-4">
        <RostoDeca className="size-10" />
        <div className="min-w-0 flex-1">
          <h2 id={tituloId} className="font-semibold">
            Deca
          </h2>
          <p className="truncate text-xs text-suave">Apoio da Amancio · {tela}</p>
        </div>
        <button
          type="button"
          onClick={() => void novaConversa()}
          disabled={mensagens.length === 0 || pensando}
          aria-label="Nova conversa"
          title="Nova conversa (a memória continua)"
          className="grid size-10 place-items-center rounded-full text-suave hover:bg-superficie-2 hover:text-texto disabled:opacity-40"
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={aoFechar} aria-label="Fechar o Deca" className="grid size-10 place-items-center rounded-full text-suave hover:bg-superficie-2 hover:text-texto">
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div ref={lista} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
        {mensagens.length === 0 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-1 pb-2 text-center">
              <CorpoDeca className="size-32" />
              <p className="mt-2 text-lg font-semibold">Oi, eu sou o Deca</p>
              <p className="max-w-[18rem] text-sm text-pretty text-suave">
                Tiro dúvida do sistema e do projeto aberto, mudo itens quando você pedir e guardo o jeito da Amancio trabalhar.
              </p>
            </div>
            {temChave === false ? (
              <div className="rounded-xl border border-linha bg-fundo p-4 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  <KeyRound className="size-4 text-estimado" aria-hidden /> Falta a chave grátis do Gemini
                </p>
                <p className="mt-1 text-suave">O Deca usa a chave do Gemini da leitura dos projetos, ou a do Groq (opcional, mais rápida).</p>
                <Botao variante="secundario" para="/ajustes" className="mt-3" onClick={aoFechar}>
                  Abrir Ajustes
                </Botao>
              </div>
            ) : (
              <ul className="flex flex-col gap-2" aria-label="Sugestões">
                {sugestoes.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => void enviar(s)}
                      className="min-h-11 w-full rounded-xl border border-linha bg-fundo px-3.5 py-2 text-left text-sm text-suave transition-colors duration-200 hover:border-acao/50 hover:text-texto"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <ol className="flex flex-col gap-4">
          {mensagens.map((m: MensagemDeca) =>
            m.autor === "pessoa" ? (
              <li key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-superficie-2 px-3.5 py-2.5 text-sm whitespace-pre-wrap">
                {m.texto}
              </li>
            ) : (
              <li key={m.id} className="flex gap-2.5">
                <RostoDeca className="size-7" />
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-sm whitespace-pre-wrap text-pretty">{m.texto}</p>
                  {m.resultados && (
                    <ul className="mt-2 flex flex-col gap-1.5" aria-label="O que o Deca fez">
                      {m.resultados.map((r, i) => (
                        <Resultado
                          key={i}
                          {...r}
                          podeDesfazer={!!desfazeres[m.id]?.[i]}
                          desfeito={desfeitos.has(`${m.id}:${i}`)}
                          aoDesfazer={() => void desfazerAcao(m.id, i)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ),
          )}
        </ol>

        {pensando && (
          <div className="mt-4 flex items-center gap-2.5 text-sm text-suave">
            <RostoDeca className="size-7 shrink-0 motion-safe:animate-pulse" />
            <span className="min-w-0 flex-1">{aviso ?? "Pensando…"}</span>
            <button
              type="button"
              onClick={() => parar.current?.abort()}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold text-texto hover:bg-superficie-2"
            >
              <CircleStop className="size-4" aria-hidden /> Parar
            </button>
          </div>
        )}
        {erro && !pensando && (
          <div role="alert" className="mt-4 rounded-xl border border-conferir/30 bg-conferir-fundo p-3 text-sm">
            <p>{erro}</p>
            {ultimaEhPessoa && (
              <button type="button" onClick={() => void pedirResposta()} className="mt-2 min-h-9 rounded-full px-3 text-sm font-semibold text-acao hover:bg-fundo/40">
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>

      <form onSubmit={aoEnviar} className="border-t border-linha p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-linha bg-fundo p-1.5 pl-3.5 focus-within:border-acao/60">
          <label htmlFor={campoId} className="sr-only">
            Mensagem para o Deca
          </label>
          <textarea
            ref={campo}
            id={campoId}
            rows={1}
            value={texto}
            onChange={(ev) => setTexto(ev.target.value)}
            onKeyDown={aoTeclar}
            placeholder="Pergunte ou peça uma mudança…"
            className="max-h-36 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm outline-none [field-sizing:content] placeholder:text-suave"
          />
          <button
            type="submit"
            disabled={!texto.trim() || pensando}
            aria-label="Enviar"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-acao text-acao-texto transition-[filter,transform] duration-200 ease-suave active:scale-[0.96] disabled:opacity-40"
          >
            <SendHorizontal className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mt-2 px-1 text-[11px] text-suave">Usa a chave grátis do Groq ou do Gemini. Conversa e memória ficam neste computador.</p>
      </form>
    </aside>
  );
}
