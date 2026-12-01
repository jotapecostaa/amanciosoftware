/**
 * Análise em andamento: uma execução por projeto (mesmo com o React montando a
 * tela duas vezes, ou a pessoa saindo e voltando no meio). Cada tela aberta é um
 * "ouvinte": ao entrar, recebe o último progresso; ao sair, para de receber.
 * `pararAnalise` cancela (botão Parar, ou projeto excluído com a análise rodando).
 */
import type { Progresso } from "../../lib/analise/analisador";

export interface OuvinteAnalise {
  progresso(p: Progresso): void;
  /** Modelo reserva que leu parte do projeto (o escolhido estava lotado). */
  reserva(modelo: string): void;
}

type Iniciar<R> = (aoProgresso: (p: Progresso) => void, aoTrocarModelo: (modelo: string) => void, sinal: AbortSignal) => Promise<R>;

interface Execucao {
  promessa: Promise<unknown>;
  controle: AbortController;
  ouvintes: Set<OuvinteAnalise>;
  ultimo?: Progresso;
  reserva?: string;
}

const emAndamento = new Map<string, Execucao>();

export function acompanharAnalise<R>(projetoId: string, iniciar: Iniciar<R>, ouvinte: OuvinteAnalise): { promessa: Promise<R>; parar(): void } {
  let execucao = emAndamento.get(projetoId);
  if (!execucao) {
    const nova: Execucao = { promessa: Promise.resolve(), controle: new AbortController(), ouvintes: new Set() };
    nova.promessa = iniciar(
      (p) => {
        nova.ultimo = p;
        for (const o of nova.ouvintes) o.progresso(p);
      },
      (m) => {
        nova.reserva = m;
        for (const o of nova.ouvintes) o.reserva(m);
      },
      nova.controle.signal,
    ).finally(() => emAndamento.delete(projetoId));
    emAndamento.set(projetoId, nova);
    execucao = nova;
  }
  execucao.ouvintes.add(ouvinte);
  if (execucao.ultimo) ouvinte.progresso(execucao.ultimo);
  if (execucao.reserva) ouvinte.reserva(execucao.reserva);
  const atual = execucao;
  return { promessa: atual.promessa as Promise<R>, parar: () => atual.ouvintes.delete(ouvinte) };
}

/** Cancela a análise do projeto, se estiver rodando. Devolve se havia uma. */
export function pararAnalise(projetoId: string): boolean {
  const execucao = emAndamento.get(projetoId);
  execucao?.controle.abort(new DOMException("Análise parada.", "AbortError"));
  return !!execucao;
}
