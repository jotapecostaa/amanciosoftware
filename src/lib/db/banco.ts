/**
 * Banco local do navegador (IndexedDB via Dexie).
 *
 * Tudo do Amancio Scan fica aqui, no próprio computador: projetos, arquivos
 * enviados, páginas renderizadas, itens extraídos, ajustes e o progresso da
 * análise (para continuar depois do limite diário do Gemini).
 */
import { Dexie, type EntityTable } from "dexie";
import type { Esquadria, Projeto } from "../dominio/tipos";
import type { EscalaPagina } from "../regras/escala";

/** Arquivo enviado (PDF ou foto), guardado inteiro. */
export interface ArquivoSalvo {
  id: string;
  projetoId: string;
  nome: string;
  mime: string;
  blob: Blob;
  paginas: number;
}

/** Página renderizada como imagem (miniatura, visor e recortes). */
export interface PaginaSalva {
  id: string;
  arquivoId: string;
  numero: number;
  imagem: Blob;
  largura: number;
  altura: number;
  /** Escala da planta (mm por px), achada pela IA ou calibrada na régua. */
  escala?: EscalaPagina;
}

/** Valor de ajuste por chave (ex.: "gemini.modelo"). */
export interface Ajuste {
  chave: string;
  valor: unknown;
}

/** Onde a análise parou: blocos ainda pendentes. */
export interface ProgressoSalvo {
  projetoId: string;
  etapa: string;
  concluido: number;
  total: number;
  pendente: string[];
  /** Dados da análise guardados entre execuções (mapa e blocos). */
  dados?: unknown;
}

export class BancoScan extends Dexie {
  projetos!: EntityTable<Projeto, "id">;
  arquivos!: EntityTable<ArquivoSalvo, "id">;
  paginas!: EntityTable<PaginaSalva, "id">;
  itens!: EntityTable<Esquadria, "id">;
  ajustes!: EntityTable<Ajuste, "chave">;
  progresso!: EntityTable<ProgressoSalvo, "projetoId">;

  constructor() {
    super("amancio-scan");
    // Só as colunas usadas em busca entram no índice.
    this.version(1).stores({
      projetos: "id, criadoEm",
      arquivos: "id, projetoId",
      paginas: "id, arquivoId",
      itens: "id, projetoId",
      ajustes: "chave",
      progresso: "projetoId",
    });
  }
}

/** Instância única usada pelo app inteiro. */
export const banco = new BancoScan();
