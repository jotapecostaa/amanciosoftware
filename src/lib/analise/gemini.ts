/**
 * Implementação do Analisador com o Gemini (plano grátis), direto do navegador.
 *
 * Conferido no SDK instalado (@google/genai 3.6, dist/genai.d.ts):
 *  - `ai.files.upload({ file: Blob, config: { mimeType, displayName } })` devolve
 *    um File com `uri` e `state` (PROCESSING → ACTIVE); `ai.files.get({ name })`.
 *  - `ai.models.generateContent({ model, contents, config })` com
 *    `config.responseMimeType = "application/json"` e `config.responseJsonSchema`.
 *  - Erros vêm como `ApiError` com `status` (429 = limite); a mensagem traz a
 *    cota (…PerDay… / …PerMinute…) e o `retryDelay`. Tratado em fila.ts.
 * PDF vai pelo Files API (até 50 MB, guardado 48 h no Google); foto vai inline.
 */
import { GoogleGenAI, createPartFromBase64, createPartFromUri, createUserContent, type Part } from "@google/genai";
import type { z } from "zod";
import { blobParaBase64 as paraBase64 } from "../arquivos/base64";
import { explicarErroGemini, type ErroGemini } from "./errosGemini";
import type { Analisador, ArquivoEntrada, EntradaAnalise, PaginaEntrada } from "./analisador";
import { instrucaoExtracao, instrucaoLocalizar, instrucaoMapa } from "./instrucoes";
import { caixasSchema, extracaoSchema, mapaSchema, paraJsonSchema } from "./respostas";

export interface ConfigGemini {
  chave: string;
  modelo: string;
  /** Intervalo entre consultas enquanto o Gemini processa o PDF enviado. */
  esperaArquivoMs?: number;
}

/**
 * Modelos Flash do plano grátis (tabela "Free Tier" de ai.google.dev/gemini-api/docs/pricing,
 * conferida em 01/12/2026). Em ordem de preferência: o primeiro lê melhor plantas;
 * o Flash-Lite é o mais rápido e com mais cota, mas erra mais em desenho técnico.
 */
export const MODELOS_GRATIS = [
  { id: "gemini-3.8-flash", rotulo: "Gemini 3.8 Flash (recomendado)" },
  { id: "gemini-3.6-flash", rotulo: "Gemini 3.6 Flash" },
  { id: "gemini-3.5-flash-lite", rotulo: "Gemini 3.5 Flash-Lite (mais rápido)" },
  { id: "gemini-2.5-flash", rotulo: "Gemini 2.5 Flash (reserva)" },
] as const;

/** Modelo usado quando a pessoa não escolheu outro em Ajustes. */
export const MODELO_PADRAO: string = MODELOS_GRATIS[0].id;

const TEMPO_MAXIMO_PROCESSAMENTO_MS = 120_000;

const lerJson = (texto: string | undefined): unknown => {
  try {
    return JSON.parse(texto ?? "");
  } catch {
    return null;
  }
};

export type ResultadoTeste = { ok: true; modelo: string; trocou: boolean } | { ok: false; erro: ErroGemini };

/** Erros em que vale tentar o próximo modelo da lista (o problema é o modelo, não a chave). */
const TROCAR_MODELO = new Set<ErroGemini["motivo"]>(["modelo_inexistente", "modelo_sem_cota", "limite_dia"]);

/**
 * Confere chave e modelo com uma geração mínima (1 consulta da cota): só listar o
 * modelo não prova que o plano grátis libera gerar com ele. Se o problema for o
 * modelo, tenta os outros modelos grátis e diz qual funcionou.
 */
export async function testarChaveGemini(chave: string, modelo: string): Promise<ResultadoTeste> {
  const ai = new GoogleGenAI({ apiKey: chave });
  const candidatos = [modelo, ...MODELOS_GRATIS.map((m) => m.id).filter((m) => m !== modelo)];
  let primeiroErro: ErroGemini | undefined;
  for (const m of candidatos) {
    try {
      await ai.models.generateContent({ model: m, contents: "Responda apenas: ok", config: { maxOutputTokens: 16 } });
      return { ok: true, modelo: m, trocou: m !== modelo };
    } catch (e) {
      const erro = explicarErroGemini(e, m);
      primeiroErro ??= erro;
      if (!TROCAR_MODELO.has(erro.motivo)) return { ok: false, erro };
    }
  }
  return { ok: false, erro: primeiroErro! };
}

export function criarAnalisadorGemini(config: ConfigGemini): Analisador {
  const ai = new GoogleGenAI({ apiKey: config.chave });
  const espera = config.esperaArquivoMs ?? 2000;
  /** arquivoId → Part já enviado (o mesmo PDF não sobe duas vezes). */
  const enviados = new Map<string, Promise<Part>>();

  /** Sobe o PDF e espera o Gemini terminar de processar. */
  async function enviarPdf(arquivo: ArquivoEntrada, sinal?: AbortSignal): Promise<Part> {
    let f = await ai.files.upload({
      file: arquivo.blob,
      config: { mimeType: arquivo.mime, displayName: arquivo.nome, abortSignal: sinal },
    });
    const inicio = Date.now();
    while (f.state === "PROCESSING") {
      if (Date.now() - inicio > TEMPO_MAXIMO_PROCESSAMENTO_MS) throw new Error(`O Gemini demorou demais para processar ${arquivo.nome}.`);
      await new Promise((r) => setTimeout(r, espera));
      f = await ai.files.get({ name: f.name! });
    }
    if (f.state === "FAILED" || !f.uri) throw new Error(`O Gemini não conseguiu ler o arquivo ${arquivo.nome}.`);
    return createPartFromUri(f.uri, f.mimeType ?? arquivo.mime);
  }

  /** Partes de todos os arquivos: PDF por referência, foto pela página renderizada. */
  async function partesDosArquivos(entrada: EntradaAnalise, sinal?: AbortSignal): Promise<Part[]> {
    return Promise.all(
      entrada.arquivos.map(async (arquivo) => {
        if (arquivo.mime === "application/pdf") {
          if (!enviados.has(arquivo.id)) {
            const envio = enviarPdf(arquivo, sinal);
            envio.catch(() => enviados.delete(arquivo.id)); // falhou: tenta subir de novo na próxima
            enviados.set(arquivo.id, envio);
          }
          return enviados.get(arquivo.id)!;
        }
        const pagina = entrada.paginas.find((p) => p.arquivoId === arquivo.id);
        const imagem = pagina?.imagem ?? arquivo.blob;
        return createPartFromBase64(await paraBase64(imagem), imagem.type || arquivo.mime);
      }),
    );
  }

  /** Uma chamada com resposta em formato fixo. Devolve o JSON (ou null se não for JSON). */
  async function pedir(partes: Part[], texto: string, schema: z.ZodType, sinal?: AbortSignal): Promise<unknown> {
    const resposta = await ai.models.generateContent({
      model: config.modelo,
      contents: createUserContent([...partes, texto]),
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: paraJsonSchema(schema),
        abortSignal: sinal,
      },
    });
    return lerJson(resposta.text);
  }

  return {
    async mapear(entrada, sinal) {
      return pedir(await partesDosArquivos(entrada, sinal), instrucaoMapa(entrada.arquivos), mapaSchema, sinal);
    },

    async extrair(entrada, bloco, sinal) {
      return pedir(await partesDosArquivos(entrada, sinal), instrucaoExtracao(entrada.arquivos, bloco, entrada.medidasTipicas), extracaoSchema, sinal);
    },

    async localizar(pagina: PaginaEntrada, codigos, sinal) {
      const imagem = createPartFromBase64(await paraBase64(pagina.imagem), pagina.imagem.type || "image/webp");
      return pedir([imagem], instrucaoLocalizar(codigos), caixasSchema, sinal);
    },
  };
}
