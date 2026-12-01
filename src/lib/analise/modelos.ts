/**
 * Lista dos modelos grátis, separada do gemini.ts para as telas mostrarem nomes
 * sem baixar o SDK do Google (ele só carrega quando a IA vai ser usada).
 */

/**
 * Modelos Flash do plano grátis para a lista de Ajustes (tabela "Free Tier" de
 * ai.google.dev/gemini-api/docs/pricing, conferida em 01/12/2026; o 2.5 Flash saiu:
 * o Google não libera mais para chaves novas). O primeiro lê melhor plantas; o
 * Flash-Lite é mais rápido, mas erra mais em desenho técnico (nunca vira reserva).
 * As reservas de verdade vêm da lista de modelos da própria chave (models.list).
 */
export const MODELOS_GRATIS = [
  { id: "gemini-3.8-flash", rotulo: "Gemini 3.8 Flash (recomendado)", reserva: true },
  { id: "gemini-3.6-flash", rotulo: "Gemini 3.6 Flash", reserva: true },
  { id: "gemini-3.5-flash-lite", rotulo: "Gemini 3.5 Flash-Lite (mais rápido)", reserva: false },
] as const;

/** Modelo usado quando a pessoa não escolheu outro em Ajustes. */
export const MODELO_PADRAO: string = MODELOS_GRATIS[0].id;
