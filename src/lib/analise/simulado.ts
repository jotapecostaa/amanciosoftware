/**
 * IA simulada: devolve itens prontos, sem rede. Usada nos testes e no modo
 * demonstração (`?simulado=1`). Pode simular limite diário, resposta inválida
 * e página sem desenho achado.
 */
import type { EsquadriaIa } from "../dominio/esquemas";
import type { Caixa } from "../dominio/tipos";
import type { Analisador, Bloco, EntradaAnalise, PaginaParaRecorte } from "./analisador";
import { LimiteDiarioError } from "./fila";

export interface OpcoesSimulado {
  /** Depois de N extrações com sucesso, lança LimiteDiarioError. */
  falharComLimiteDiarioApos?: number;
  /** O bloco que contém esta página sempre devolve resposta inválida. */
  paginaComRespostaInvalida?: number;
  /** Caixa por código. Ausente = toda página acha [100,100,400,400]; {} = nada é achado. */
  caixas?: Record<string, Caixa>;
}

export interface AnalisadorSimulado extends Analisador {
  chamadas: { mapear: number; extrair: number; localizar: number };
}

const CAIXA_PADRAO: Caixa = [100, 100, 400, 400];

export function criarAnalisadorSimulado(itens: EsquadriaIa[], opcoes: OpcoesSimulado = {}): AnalisadorSimulado {
  const chamadas = { mapear: 0, extrair: 0, localizar: 0 };
  let extracoesOk = 0;

  return {
    chamadas,

    async mapear(entrada: EntradaAnalise) {
      chamadas.mapear++;
      return {
        paginas: entrada.paginas.map((p) => ({ arquivoId: p.arquivoId, pagina: p.numero, tipo: "planta", temEsquadria: true })),
      };
    },

    async extrair(_entrada: EntradaAnalise, bloco: Bloco) {
      chamadas.extrair++;
      if (opcoes.falharComLimiteDiarioApos !== undefined && extracoesOk >= opcoes.falharComLimiteDiarioApos) {
        throw new LimiteDiarioError();
      }
      if (bloco.paginas.some((p) => p.pagina === opcoes.paginaComRespostaInvalida)) return { resposta: "inválida" };
      extracoesOk++;
      const primeiro = bloco.paginas[0];
      return {
        itens: itens.filter((e) => {
          const o = e.codigo.origem;
          // Item sem origem cai no primeiro bloco.
          if (!o) return primeiro?.pagina === 1;
          return bloco.paginas.some((p) => p.arquivoId === o.arquivoId && p.pagina === o.pagina);
        }),
      };
    },

    async localizar(lote: PaginaParaRecorte[]) {
      chamadas.localizar++;
      const mapa = opcoes.caixas;
      return {
        caixas: lote.flatMap(({ codigos }, i) =>
          codigos.filter((c) => !mapa || c in mapa).map((codigo) => ({ imagem: i + 1, codigo, caixa: mapa?.[codigo] ?? CAIXA_PADRAO })),
        ),
      };
    },
  };
}
