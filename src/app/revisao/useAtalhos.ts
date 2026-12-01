/**
 * Atalhos de teclado da revisão (ignorados enquanto se digita em um campo).
 *   J / K  próximo / anterior     N  próximo a conferir
 *   E      abrir o editor         X  tirar/pôr na relação
 *   Esc    fechar o editor        ?  ajuda dos atalhos
 */
import { useEffect } from "react";

export interface AcoesAtalhos {
  proximo: () => void;
  anterior: () => void;
  proximoAConferir: () => void;
  abrir: () => void;
  alternarRelacao: () => void;
  fechar: () => void;
  ajuda: () => void;
}

export const LISTA_ATALHOS: [string, string][] = [
  ["J", "Próximo item"],
  ["K", "Item anterior"],
  ["N", "Próximo a conferir"],
  ["E", "Abrir o editor"],
  ["X", "Tirar ou pôr na relação"],
  ["Esc", "Fechar o editor"],
  ["?", "Esta ajuda"],
];

const digitando = (alvo: EventTarget | null) =>
  alvo instanceof HTMLElement && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName));

export function useAtalhos(acoes: AcoesAtalhos) {
  useEffect(() => {
    function tecla(ev: KeyboardEvent) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || digitando(ev.target)) return;
      const mapa: Record<string, () => void> = {
        j: acoes.proximo,
        k: acoes.anterior,
        n: acoes.proximoAConferir,
        e: acoes.abrir,
        x: acoes.alternarRelacao,
        escape: acoes.fechar,
        "?": acoes.ajuda,
      };
      const acao = mapa[ev.key.toLowerCase()];
      if (!acao) return;
      ev.preventDefault();
      acao();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });
}
