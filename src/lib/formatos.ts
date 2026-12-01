/**
 * Formatação para a tela e o PDF (datas, medidas, etapas), em português.
 */
import type { EtapaProjeto, Medida } from "./dominio/tipos";

export function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** 1200 → "1.200". */
export const mm = (n: number) => n.toLocaleString("pt-BR");

/** "1.200 × 1.000 mm". */
export function formatarMedida(m: Pick<Medida, "largura" | "altura">): string {
  return `${mm(m.largura)} × ${mm(m.altura)} mm`;
}

export const ROTULO_REFERENCIA: Record<Medida["referencia"], string> = {
  vao: "vão",
  esquadria: "esquadria",
  nao_informado: "vão ou esquadria não informado",
};

export const ROTULO_ETAPA: Record<EtapaProjeto, string> = {
  enviado: "Enviado",
  analisando: "Em análise",
  revisao: "Em revisão",
  concluido: "Concluído",
};

/** Resultado da linha Suprema para mostrar. */
export const ROTULO_SUPREMA = { atende: "Atende", nao_atende: "Não atende", avaliar: "Avaliar" } as const;

/** Plural simples: plural(3, "esquadria") → "3 esquadrias". */
export function plural(n: number, palavra: string, plural = `${palavra}s`): string {
  return `${n} ${n === 1 ? palavra : plural}`;
}

/** "Orçamento 2026-001", ou aviso quando o nº ainda não foi informado (é opcional). */
export const rotuloOrcamento = (numero: string) => (numero.trim() ? `Orçamento ${numero.trim()}` : "Sem nº de orçamento");
