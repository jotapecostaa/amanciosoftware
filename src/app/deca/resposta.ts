/**
 * Formato fixo da resposta do Deca: o texto da conversa e as ações que o sistema
 * executa (mudar item, lembrar, esquecer). Uma chamada só por mensagem, para
 * gastar pouco da cota grátis do Gemini.
 *
 * O esquema é permissivo de propósito (tudo opcional, sem limites numéricos):
 * quem confere valores e diz o que não deu é `aplicarAcoes`.
 */
import { z } from "zod";
import { TIPOS } from "../../lib/dominio/tipos";

export const acaoDecaSchema = z.object({
  tipo: z.enum(["alterar_item", "lembrar", "esquecer"]),
  item: z.string().optional().describe("alterar_item: a ref do item, como está na lista (ex.: J03 ou #4)"),
  campos: z
    .object({
      modelo: z.string().optional().describe("nome no formato do W.Vetro, em maiúsculas"),
      tipo: z.enum(TIPOS).optional(),
      ambiente: z.string().optional(),
      quantidade: z.number().optional(),
      largura: z.number().optional().describe("mm"),
      altura: z.number().optional().describe("mm"),
      vidro: z.string().optional(),
      persiana: z.enum(["sim", "nao"]).optional(),
      naRelacao: z.boolean().optional().describe("false = tirar da relação; true = pôr de volta"),
    })
    .optional(),
  texto: z.string().optional().describe("lembrar: o que guardar, numa frase curta e completa"),
  escopo: z.enum(["geral", "projeto"]).optional().describe("lembrar: geral = hábito da Amancio; projeto = só o projeto aberto"),
  memoria: z.string().optional().describe("esquecer: o id da memória"),
});

export const respostaDecaSchema = z.object({
  resposta: z.string().describe("texto para a pessoa: curto, em português, sem markdown"),
  acoes: z.array(acaoDecaSchema).describe("vazio quando a pessoa só perguntou"),
});

export type AcaoDeca = z.infer<typeof acaoDecaSchema>;
export type RespostaDeca = z.infer<typeof respostaDecaSchema>;

/** Valida o que a IA devolveu. Texto sem ações válidas ainda serve; sem texto, null. */
export function lerRespostaDeca(bruto: unknown): RespostaDeca | null {
  const ok = respostaDecaSchema.safeParse(bruto);
  if (ok.success) return ok.data;
  const texto = (bruto as { resposta?: unknown } | null)?.resposta;
  return typeof texto === "string" && texto.trim() ? { resposta: texto, acoes: [] } : null;
}
