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
  /** Avisado quando o modelo escolhido falha (cheio, sem cota) e outro grátis assume. */
  aoTrocarModelo?: (modelo: string) => void;
  /** Esperas antes de tentar de novo o MESMO modelo lotado (503). Padrão: 5 s e 15 s. */
  esperasLotadoMs?: number[];
}

/** O 503 "high demand" costuma passar em segundos: insiste no modelo bom antes de trocar. */
const ESPERAS_LOTADO_MS = [5_000, 15_000];

/**
 * Modelos Flash do plano grátis (tabela "Free Tier" de ai.google.dev/gemini-api/docs/pricing,
 * conferida em 01/12/2026). Em ordem de preferência: o primeiro lê melhor plantas;
 * o Flash-Lite é o mais rápido e com mais cota, mas erra mais em desenho técnico.
 */
export const MODELOS_GRATIS = [
  { id: "gemini-3.8-flash", rotulo: "Gemini 3.8 Flash (recomendado)", reserva: true },
  { id: "gemini-3.6-flash", rotulo: "Gemini 3.6 Flash", reserva: true },
  { id: "gemini-3.5-flash-lite", rotulo: "Gemini 3.5 Flash-Lite (mais rápido)", reserva: false },
  { id: "gemini-2.5-flash", rotulo: "Gemini 2.5 Flash (reserva)", reserva: true },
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

export type ResultadoTeste =
  | { ok: true; modelo: string; trocou: boolean; motivoTroca?: ErroGemini["motivo"] }
  | { ok: false; erro: ErroGemini };

/**
 * Erros em que vale tentar o próximo modelo da lista: o problema é o modelo
 * (lotado, sem cota no grátis, inexistente, cota do dia acabou), não a chave.
 */
const TROCAR_MODELO = new Set<ErroGemini["motivo"]>(["sobrecarregado", "modelo_inexistente", "modelo_sem_cota", "limite_dia"]);

/**
 * O modelo escolhido primeiro, depois as reservas do mesmo nível (Flash), na ordem de
 * preferência. O Flash-Lite nunca entra como reserva: erra mais em desenho técnico.
 */
const cadeiaDeModelos = (modelo: string) => [modelo, ...MODELOS_GRATIS.filter((m) => m.reserva && m.id !== modelo).map((m) => m.id)];

/**
 * Confere chave e modelo com uma geração mínima (1 consulta da cota): só listar o
 * modelo não prova que o plano grátis libera gerar com ele. Se o problema for o
 * modelo, tenta os outros modelos grátis e diz qual funcionou.
 */
export async function testarChaveGemini(chave: string, modelo: string): Promise<ResultadoTeste> {
  const ai = new GoogleGenAI({ apiKey: chave });
  let primeiroErro: ErroGemini | undefined;
  for (const m of cadeiaDeModelos(modelo)) {
    try {
      await ai.models.generateContent({ model: m, contents: "Responda apenas: ok", config: { maxOutputTokens: 16 } });
      return m === modelo ? { ok: true, modelo: m, trocou: false } : { ok: true, modelo: m, trocou: true, motivoTroca: primeiroErro?.motivo };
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

  const esperas = config.esperasLotadoMs ?? ESPERAS_LOTADO_MS;
  /** Modelos que não servem nesta análise (sem cota, inexistente, cota do dia no fim). */
  const descartados = new Set<string>();
  /** Último erro de modelo descartado (devolvido se não sobrar nenhum modelo). */
  let erroPermanente: unknown;

  /**
   * Uma chamada com resposta em formato fixo. Devolve o JSON (ou null se não for JSON).
   * Qualidade primeiro:
   *  - lotado (503): espera e tenta de novo o mesmo modelo; persistindo, usa a próxima
   *    reserva Flash só nesta chamada (a seguinte volta ao melhor modelo);
   *  - sem cota / inexistente / cota do dia: descarta o modelo nesta análise.
   * Todos falharam: sobe o último erro (a fila em fila.ts espera e tenta de novo).
   */
  async function pedir(partes: Part[], texto: string, schema: z.ZodType, sinal?: AbortSignal): Promise<unknown> {
    let ultimoErro: unknown = erroPermanente;
    const cadeia = cadeiaDeModelos(config.modelo).filter((m) => !descartados.has(m));
    for (const [i, modelo] of cadeia.entries()) {
      const tentativas = i === 0 ? esperas.length + 1 : 2;
      for (let t = 0; t < tentativas; t++) {
        try {
          const resposta = await ai.models.generateContent({
            model: modelo,
            contents: createUserContent([...partes, texto]),
            config: {
              responseMimeType: "application/json",
              responseJsonSchema: paraJsonSchema(schema),
              abortSignal: sinal,
            },
          });
          if (modelo !== config.modelo) config.aoTrocarModelo?.(modelo);
          return lerJson(resposta.text);
        } catch (erro) {
          const { motivo } = explicarErroGemini(erro);
          if (!TROCAR_MODELO.has(motivo)) throw erro;
          ultimoErro = erro;
          if (motivo !== "sobrecarregado") {
            descartados.add(modelo);
            erroPermanente = erro;
            break;
          }
          if (t < tentativas - 1) await new Promise((r) => setTimeout(r, esperas[Math.min(t, esperas.length - 1)] ?? 0));
        }
      }
    }
    throw ultimoErro;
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
