/**
 * Esquemas Zod do formato que a IA devolve para cada esquadria.
 *
 * O mesmo esquema serve para duas coisas:
 *  1. gerar o JSON Schema enviado ao Gemini (resposta em formato fixo);
 *  2. validar a resposta antes de entrar no sistema.
 *
 * Faixas e caixas usam listas de tamanho fixo (minItems/maxItems) em vez de
 * tuplas, porque o formato fixo do Gemini aceita listas com mais segurança.
 */
import { z } from "zod";
import { TIPOS } from "./tipos";

const statusSchema = z.enum(["confirmado", "estimado", "conferir"]);

export const origemSchema = z.object({
  arquivoId: z.string().describe("id do arquivo informado no pedido"),
  pagina: z.number().int().min(1).describe("página, começando em 1"),
  trecho: z.string().optional().describe("texto exatamente como está no projeto"),
  caixa: z
    .array(z.number().min(0).max(1000))
    .min(4)
    .max(4)
    .optional()
    .describe("região do desenho na página: [ymin, xmin, ymax, xmax] de 0 a 1000"),
});

/** Monta o esquema de um Campo<T> a partir do esquema do valor. */
function campo<T extends z.ZodType>(valor: T) {
  return z.object({
    valor: valor.nullable(),
    status: statusSchema,
    origem: origemSchema.optional(),
    base: z.string().optional().describe("como foi estimado, ou motivo da conferência"),
    confianca: z.enum(["alta", "media", "baixa"]).optional(),
    faixa: z.array(valor).min(2).max(2).optional().describe("[mínimo, máximo] quando a confiança é baixa"),
  });
}

export const medidaSchema = z.object({
  largura: z.number().positive().describe("milímetros"),
  altura: z.number().positive().describe("milímetros"),
  referencia: z.enum(["vao", "esquadria", "nao_informado"]),
});

const caixaSchema = z.array(z.number().min(0).max(1000)).min(4).max(4);

/** Dados para medir pela escala da planta (método da régua). */
export const medicaoPlantaSchema = z.object({
  arquivoId: z.string(),
  pagina: z.number().int().min(1),
  cota: z.object({
    mm: z.number().positive().describe("valor da cota escrita, em mm (4,00 m = 4000)"),
    trecho: z.string().optional().describe("texto da cota como está no projeto"),
    caixa: caixaSchema.describe("linha de cota inteira, [ymin, xmin, ymax, xmax] de 0 a 1000"),
  }),
  vao: caixaSchema.describe("vão da esquadria na parede, [ymin, xmin, ymax, xmax] de 0 a 1000"),
});

export const esquadriaIaSchema = z.object({
  codigo: campo(z.string()),
  ambiente: campo(z.string()),
  tipo: campo(z.enum(TIPOS)),
  modelo: campo(z.string()),
  material: campo(z.enum(["aluminio", "outro"])),
  quantidade: campo(z.number().int().positive()),
  medida: campo(medidaSchema),
  vidro: campo(z.string()),
  acabamento: campo(z.string()),
  persiana: campo(z.enum(["sim", "nao"])),
  imagem: z.object({
    tipo: z.enum(["projeto", "ilustrativa"]),
    origem: origemSchema.optional(),
  }),
  observacoesWVetro: z.string().describe("dicas para achar o modelo e lançar no W.Vetro"),
  medicaoPlanta: medicaoPlantaSchema.optional().describe("só quando a medida vem da escala da planta"),
});

/** Esquadria como a IA devolve (antes de ganhar id, projeto e avaliação). */
export type EsquadriaIa = z.infer<typeof esquadriaIaSchema>;
