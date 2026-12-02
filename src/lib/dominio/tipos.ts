/**
 * Tipos do domínio do Amancio Scan (spec §10).
 *
 * Regra central: todo dado de uma esquadria é um `Campo`, com selo
 * (confirmado, estimado, conferir) e, quando der, a origem no projeto.
 * Medidas sempre em milímetros.
 */

/** Selo de confiabilidade de um dado. */
export type Status = "confirmado" | "estimado" | "conferir";

/** Caixa de uma região na página: [ymin, xmin, ymax, xmax], de 0 a 1000. */
export type Caixa = [number, number, number, number];

/** Onde o dado foi encontrado no projeto. */
export interface Origem {
  arquivoId: string;
  /** Página, começando em 1. */
  pagina: number;
  /** Texto do projeto, como estava escrito. */
  trecho?: string;
  caixa?: Caixa;
}

/** Um dado com selo. Ver `validarCampo` para as regras de coerência. */
export interface Campo<T> {
  /** null = nada a afirmar. */
  valor: T | null;
  status: Status;
  /** Obrigatório quando "confirmado" (exceto edição manual). */
  origem?: Origem;
  /** Obrigatório quando "estimado": como foi calculado. Em "conferir", o motivo. */
  base?: string;
  confianca?: "alta" | "media" | "baixa";
  /** Obrigatório quando confiança "baixa": [mínimo, máximo]. */
  faixa?: [T, T];
  /** true = valor digitado pela pessoa na revisão. */
  manual?: boolean;
}

/** Medida em mm, dizendo se é do vão ou da esquadria. */
export interface Medida {
  largura: number;
  altura: number;
  referencia: "vao" | "esquadria" | "nao_informado";
}

/**
 * O que a IA localizou na planta para medir pela escala (método da régua):
 * uma cota escrita com a linha dela, e o vão da esquadria na parede.
 */
export interface MedicaoPlanta {
  arquivoId: string;
  pagina: number;
  cota: { mm: number; trecho?: string; caixa: Caixa };
  vao: Caixa;
}

export const TIPOS = [
  "janela",
  "porta_giro",
  "porta_correr",
  "porta_janela",
  "maxim_ar",
  "basculante",
  "fachada",
  "outro",
] as const;

export type Tipo = (typeof TIPOS)[number];

/** Nome de cada tipo para mostrar na tela e no PDF. */
export const ROTULO_TIPO: Record<Tipo, string> = {
  janela: "Janela",
  porta_giro: "Porta de giro",
  porta_correr: "Porta de correr",
  porta_janela: "Porta-janela",
  maxim_ar: "Maxim-ar",
  basculante: "Basculante",
  fachada: "Fachada",
  outro: "Outro",
};

export type ResultadoSuprema = "atende" | "nao_atende" | "avaliar";

export interface AvaliacaoSuprema {
  resultado: ResultadoSuprema;
  /** Regra usada (ver `src/data/regrasSuprema.ts`). */
  regraId?: string;
  /** Explicação curta, com a fonte. */
  nota: string;
  /** Outra montagem que cabe melhor (ex.: "fazer com 04 folhas"). */
  sugestao?: string;
}

export interface ImagemEsquadria {
  /** "projeto" = recorte do desenho; "ilustrativa" = desenho genérico do tipo. */
  tipo: "projeto" | "ilustrativa";
  origem?: Origem;
  recorte?: Blob;
}

export interface Esquadria {
  id: string;
  projetoId: string;
  codigo: Campo<string>;
  ambiente: Campo<string>;
  tipo: Campo<Tipo>;
  modelo: Campo<string>;
  material: Campo<"aluminio" | "outro">;
  quantidade: Campo<number>;
  medida: Campo<Medida>;
  vidro: Campo<string>;
  acabamento: Campo<string>;
  /** valor null = não informado no projeto. */
  persiana: Campo<"sim" | "nao">;
  suprema: AvaliacaoSuprema;
  imagem: ImagemEsquadria;
  observacoesWVetro: string;
  /** Dados da planta para medir pela escala (quando a IA achou). */
  medicaoPlanta?: MedicaoPlanta;
  /** false = filtrado para fora da relação. */
  incluido: boolean;
  /** true depois de qualquer edição manual. */
  editadoPorPessoa: boolean;
}

/** Início do trecho de uma quantidade contada nos rótulos da planta (sem quadro). */
export const TRECHO_CONTAGEM = "contagem na planta";

/** Nomes dos campos com selo de uma esquadria (para percorrer todos). */
export const CAMPOS_COM_SELO = [
  "codigo",
  "ambiente",
  "tipo",
  "modelo",
  "material",
  "quantidade",
  "medida",
  "vidro",
  "acabamento",
  "persiana",
] as const satisfies readonly (keyof Esquadria)[];

export type EtapaProjeto = "enviado" | "analisando" | "revisao" | "concluido";

export interface Projeto {
  id: string;
  cliente: string;
  numeroOrcamento: string;
  /** Data ISO. */
  criadoEm: string;
  etapa: EtapaProjeto;
  arquivos: { id: string; nome: string; paginas: number }[];
}
