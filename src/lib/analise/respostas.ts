/**
 * Esquemas das respostas da IA para cada operação (mapa, extração, caixas).
 * Também geram o JSON Schema enviado ao Gemini (resposta em formato fixo).
 */
import { z } from "zod";
import { esquadriaIaSchema } from "../dominio/esquemas";

export const TIPOS_PAGINA = ["planta", "quadro", "fachada", "corte", "detalhe", "memorial", "foto", "outro"] as const;

export const mapaSchema = z.object({
  paginas: z.array(
    z.object({
      arquivoId: z.string(),
      pagina: z.number().int().min(1),
      tipo: z.enum(TIPOS_PAGINA),
      temEsquadria: z.boolean().describe("a página mostra ou lista esquadrias (janelas, portas, fachadas)"),
    }),
  ),
});

/** Extração: a lista é validada item a item no executar (um item ruim não derruba o bloco). */
export const extracaoSchema = z.object({ itens: z.array(esquadriaIaSchema) });
export const extracaoSoltaSchema = z.object({ itens: z.array(z.unknown()) });

export const caixasSchema = z.object({
  caixas: z.array(
    z.object({
      imagem: z.number().int().min(1).describe("número da imagem, na ordem enviada (1 = primeira)"),
      codigo: z.string(),
      caixa: z.array(z.number().min(0).max(1000)).min(4).max(4).describe("[ymin, xmin, ymax, xmax] de 0 a 1000"),
    }),
  ),
});

export type MapaProjeto = z.infer<typeof mapaSchema>;

/** JSON Schema para o Gemini, sem a chave "$schema" (o Gemini não precisa dela). */
export function paraJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const js = z.toJSONSchema(schema) as Record<string, unknown>;
  delete js.$schema;
  return js;
}
