/**
 * Contrato entre o sistema e a IA que lê os projetos.
 *
 * O Gemini é a primeira implementação (gemini.ts); o simulado (simulado.ts)
 * serve para testes e demonstração. Outra IA entra implementando estas três
 * operações, sem mexer nas telas.
 *
 * As respostas voltam "cruas" (unknown) de propósito: quem valida é o
 * executar.ts, com os esquemas de respostas.ts, num lugar só.
 */
import type { Caixa } from "../dominio/tipos";
import type { Correcao } from "../aprendizado";
import type { Memoria } from "../memoria";
import type { MedidaTipica } from "../regras/estimativa";

export type EtapaAnalise = "mapa" | "extracao" | "imagens" | "regras";

export interface Progresso {
  etapa: EtapaAnalise;
  concluido: number;
  total: number;
  mensagem: string;
}

export interface ArquivoEntrada {
  id: string;
  nome: string;
  mime: string;
  blob: Blob;
}

export interface PaginaEntrada {
  arquivoId: string;
  numero: number;
  /** Página renderizada (WebP). */
  imagem: Blob;
}

export interface EntradaAnalise {
  arquivos: ArquivoEntrada[];
  paginas: PaginaEntrada[];
  /** Tabela de medidas típicas dos Ajustes (estimativa grosseira). */
  medidasTipicas?: MedidaTipica[];
  /** Correções feitas pela Amancio em revisões anteriores (aprendizado). */
  correcoes?: Correcao[];
  /** O que a Amancio contou ao Deca e vale neste projeto (hábitos gerais + notas dele). */
  memorias?: Memoria[];
}

export interface RefPagina {
  arquivoId: string;
  pagina: number;
}

/** Grupo de páginas lido numa chamada só. `contexto` = quadro de esquadrias. */
export interface Bloco {
  id: string;
  paginas: RefPagina[];
  contexto: RefPagina[];
}

/** Uma página do lote de recorte e os códigos que apontam para ela. */
export interface PaginaParaRecorte {
  pagina: PaginaEntrada;
  codigos: string[];
}

export interface CaixaAchada {
  /** Número da imagem no lote (1 = primeira página enviada). */
  imagem: number;
  codigo: string;
  caixa: Caixa;
}

export interface Analisador {
  /** Classifica as páginas (planta, quadro, fachada...). Resposta: `{ paginas: [...] }`. */
  mapear(entrada: EntradaAnalise, sinal?: AbortSignal): Promise<unknown>;
  /** Lê as esquadrias das páginas do bloco. Resposta: `{ itens: EsquadriaIa[] }`. */
  extrair(entrada: EntradaAnalise, bloco: Bloco, sinal?: AbortSignal): Promise<unknown>;
  /** Acha o desenho de cada código em várias páginas numa consulta só. Resposta: `{ caixas: CaixaAchada[] }`. */
  localizar(lote: PaginaParaRecorte[], sinal?: AbortSignal): Promise<unknown>;
}
