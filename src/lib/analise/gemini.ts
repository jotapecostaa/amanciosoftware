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
 * O PDF enviado fica anotado (`envios`): na próxima rodada (Continuar, Tentar de novo)
 * ele é conferido no Google com `files.get` e reaproveitado, sem subir de novo.
 */
import { GoogleGenAI, MediaResolution, ThinkingLevel, createPartFromBase64, createPartFromUri, createUserContent, type ContentListUnion, type Part } from "@google/genai";
import type { z } from "zod";
import { blobParaBase64 as paraBase64 } from "../arquivos/base64";
import { explicarErroGemini, type ErroGemini } from "./errosGemini";
import type { Analisador, ArquivoEntrada, EntradaAnalise } from "./analisador";
import { instrucaoExtracao, instrucaoLocalizar, instrucaoMapa } from "./instrucoes";
import { caixasSchema, extracaoSchema, mapaSchema, paraJsonSchema } from "./respostas";
import { MODELOS_GRATIS } from "./modelos";
import type { RegistroUso } from "./usoGemini";

export interface ConfigGemini {
  chave: string;
  modelo: string;
  /** Intervalo entre consultas enquanto o Gemini processa o PDF enviado. */
  esperaArquivoMs?: number;
  /** Avisado quando o modelo escolhido falha (cheio, sem cota) e outro grátis assume. */
  aoTrocarModelo?: (modelo: string) => void;
  /** Esperas antes de tentar de novo o MESMO modelo lotado (503). Padrão: 5 s e 15 s. */
  esperasLotadoMs?: number[];
  /** Quanto tempo um modelo lotado fica no fim da fila (padrão: DESCANSO_LOTADO_MS). */
  descansoLotadoMs?: number;
  /** Avisado a cada consulta respondida e a cada erro de cota (uso do dia em Ajustes). */
  uso?: RegistroUso;
  /** Onde fica anotado o PDF já enviado ao Google, por arquivo (ver enviosGemini.ts). */
  envios?: GuardaEnvios;
  /** Tempo máximo de cada consulta da análise, em ms (padrão: LIMITES_ANALISE_MS). */
  limitesMs?: Partial<Record<keyof Analisador, number>>;
}

/**
 * Tempo máximo de cada consulta da análise. A leitura das esquadrias é a mais longa
 * (resposta grande); sem limite, um pedido que o Google não devolve travava a tela.
 */
const LIMITES_ANALISE_MS: Record<keyof Analisador, number> = { mapear: 180_000, extrair: 600_000, localizar: 180_000 };

/** PDF já enviado ao Files API do Google. */
export interface EnvioGemini {
  name: string;
  uri: string;
  mimeType: string;
}

export interface GuardaEnvios {
  ler(arquivoId: string): Promise<EnvioGemini | undefined>;
  gravar(arquivoId: string, envio: EnvioGemini): Promise<void>;
}

/** Erro 429 (cota): o pedidor avisa o registro de uso com a mensagem do Google. */
function avisarCota(uso: RegistroUso | undefined, modelo: string, erro: unknown) {
  if ((erro as { status?: number })?.status === 429) uso?.erroDeCota(modelo, String((erro as Error)?.message ?? ""));
}

/** O 503 "high demand" costuma passar em segundos: insiste no modelo bom antes de trocar. */
const ESPERAS_LOTADO_MS = [5_000, 15_000];

/**
 * Modelo que seguiu lotado depois das esperas vai para o fim da fila por este tempo.
 * Teste real (12/2026): o 503 do Google leva de 35 a 75 s para voltar; insistir no
 * lotado a cada consulta somava minutos por parte e a análise parecia travada.
 */
const DESCANSO_LOTADO_MS = 5 * 60_000;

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

/** "gemini-3.8-flash" → [3, 8]. Só Flash estável (sem lite, preview, tts, live, latest...). */
function versaoFlash(nome: string): number[] | null {
  const achado = /^gemini-(\d+(?:\.\d+)*)-flash$/.exec(nome);
  return achado ? achado[1]!.split(".").map(Number) : null;
}

/**
 * Reservas de mesmo nível a partir dos modelos que a chave tem: Flash estáveis,
 * do mais novo para o mais antigo, sem o modelo escolhido. (Flash-Lite nunca.)
 */
export function escolherReservas(nomes: string[], escolhido: string): string[] {
  const comVersao = nomes.flatMap((n) => {
    const v = versaoFlash(n);
    return v && n !== escolhido ? [{ n, v }] : [];
  });
  comVersao.sort((a, b) => {
    for (let i = 0; i < Math.max(a.v.length, b.v.length); i++) {
      const d = (b.v[i] ?? 0) - (a.v[i] ?? 0);
      if (d) return d;
    }
    return 0;
  });
  return [...new Set(comVersao.map((x) => x.n))];
}

/** Modelos que a chave pode usar para gerar (consulta grátis, não gasta cota). null = não deu para listar. */
async function modelosDaChave(ai: GoogleGenAI): Promise<string[] | null> {
  try {
    const nomes: string[] = [];
    for await (const m of await ai.models.list({ config: { pageSize: 200 } })) {
      if (m.name && (!m.supportedActions || m.supportedActions.includes("generateContent"))) nomes.push(m.name.replace(/^models\//, ""));
    }
    return nomes;
  } catch {
    return null;
  }
}

/** O escolhido primeiro, depois as reservas (as da chave; sem lista, as de fábrica). */
async function montarCadeia(ai: GoogleGenAI, modelo: string): Promise<string[]> {
  const daChave = await modelosDaChave(ai);
  const reservas = daChave ? escolherReservas(daChave, modelo) : MODELOS_GRATIS.filter((m) => m.reserva && m.id !== modelo).map((m) => m.id);
  return [modelo, ...reservas];
}

/** O erro que importa para a pessoa: lotado primeiro (passa sozinho); senão, o do modelo escolhido. */
function erroPrincipal(erros: unknown[]): unknown {
  return erros.find((e) => explicarErroGemini(e).motivo === "sobrecarregado") ?? erros[0];
}

/**
 * Confere chave e modelo com uma geração mínima (1 consulta da cota): só listar o
 * modelo não prova que o plano grátis libera gerar com ele. Se o problema for o
 * modelo, tenta os outros modelos grátis e diz qual funcionou.
 */
export async function testarChaveGemini(chave: string, modelo: string, uso?: RegistroUso): Promise<ResultadoTeste> {
  const ai = new GoogleGenAI({ apiKey: chave });
  let primeiroErro: ErroGemini | undefined;
  for (const m of await montarCadeia(ai, modelo)) {
    try {
      await ai.models.generateContent({ model: m, contents: "Responda apenas: ok", config: { maxOutputTokens: 16 } });
      uso?.consulta(m);
      return m === modelo ? { ok: true, modelo: m, trocou: false } : { ok: true, modelo: m, trocou: true, motivoTroca: primeiroErro?.motivo };
    } catch (e) {
      avisarCota(uso, m, e);
      const erro = explicarErroGemini(e, m);
      primeiroErro ??= erro;
      if (!TROCAR_MODELO.has(erro.motivo)) return { ok: false, erro };
    }
  }
  return { ok: false, erro: primeiroErro! };
}

/** Um pedido ao Gemini com resposta em JSON de formato fixo. */
export interface PedidoGemini {
  contents: ContentListUnion;
  schema: z.ZodType;
  /** Instrução de sistema (quem a IA é, regras da conversa). */
  sistema?: string;
  sinal?: AbortSignal;
  /** Conversa (Deca): pouco raciocínio antes de responder. Os Gemini 3 pensam muito por padrão (lento para chat). */
  rapido?: boolean;
  /**
   * Páginas em resolução alta (o dobro de tokens por página). Teste real: no padrão, uma
   * folha A1 vira ~560 tokens e os rótulos J1/P2 da planta somem (ambiente errado).
   */
  altaResolucao?: boolean;
  /** Tempo máximo de cada tentativa, em ms. Passou: ErroDemorou. */
  limiteMs?: number;
  /** Avisado antes de esperar para tentar de novo um modelo lotado (modelo, espera em ms). */
  aoEsperar?: (modelo: string, esperaMs: number) => void;
}

/** O Google não respondeu dentro do tempo limite. */
export class ErroDemorou extends Error {
  constructor(segundos: number) {
    super(`O Google não respondeu em ${segundos} s. Tente de novo; se continuar, pode ser a internet ou o Google lotado.`);
    this.name = "ErroDemorou";
  }
}

/** Gemini 3 ou mais novo (aceita thinkingLevel; o 2.5 só aceita thinkingBudget). */
const aceitaNivelDeRaciocinio = (modelo: string) => Number(/^gemini-(\d+)/.exec(modelo)?.[1] ?? 0) >= 3;

/**
 * Faz pedidos com a cadeia de modelos (escolhido + reservas da chave). Devolve o JSON
 * (ou null se não for JSON). Qualidade primeiro:
 *  - lotado (503): espera e tenta de novo o mesmo modelo; persistindo, usa a próxima
 *    reserva Flash, e o lotado vai para o fim da fila por alguns minutos (DESCANSO_LOTADO_MS);
 *  - sem cota / inexistente / cota do dia: descarta o modelo neste pedidor.
 * Todos falharam: sobe o erro que importa (lotado, ou o do modelo escolhido).
 * Usado pela análise dos projetos e pelo Deca.
 */
export function criarPedidorGemini(
  config: Pick<ConfigGemini, "chave" | "modelo" | "aoTrocarModelo" | "esperasLotadoMs" | "descansoLotadoMs" | "uso">,
  ai = new GoogleGenAI({ apiKey: config.chave }),
) {
  const esperas = config.esperasLotadoMs ?? ESPERAS_LOTADO_MS;
  const descanso = config.descansoLotadoMs ?? DESCANSO_LOTADO_MS;
  /** Modelo lotado → até quando fica no fim da fila. */
  const lotadoAte = new Map<string, number>();
  const descansando = (m: string) => (lotadoAte.get(m) ?? 0) > Date.now();
  /** Escolhido + reservas da chave (montada uma vez, na primeira consulta). */
  let cadeia: Promise<string[]> | undefined;
  /** Modelos que não servem aqui (sem cota, inexistente, cota do dia no fim) e o erro de cada. */
  const descartados = new Map<string, unknown>();

  return async function pedir({ contents, schema, sistema, sinal, rapido, altaResolucao, limiteMs, aoEsperar }: PedidoGemini): Promise<unknown> {
    cadeia ??= montarCadeia(ai, config.modelo);
    const todos = await cadeia;
    const erros: unknown[] = todos.filter((m) => descartados.has(m)).map((m) => descartados.get(m));
    const uteis = todos.filter((m) => !descartados.has(m));
    const ordem = [...uteis.filter((m) => !descansando(m)), ...uteis.filter(descansando)];
    for (const modelo of ordem) {
      // Só o escolhido, fora do descanso, ganha as esperas; os outros têm 2 tentativas.
      const tentativas = modelo === config.modelo && !descansando(modelo) ? esperas.length + 1 : 2;
      for (let t = 0; t < tentativas; t++) {
        const relogio = limiteMs ? AbortSignal.timeout(limiteMs) : undefined;
        try {
          const resposta = await ai.models.generateContent({
            model: modelo,
            contents,
            config: {
              responseMimeType: "application/json",
              responseJsonSchema: paraJsonSchema(schema),
              ...(sistema && { systemInstruction: sistema }),
              ...(rapido && aceitaNivelDeRaciocinio(modelo) && { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
              ...(altaResolucao && { mediaResolution: MediaResolution.MEDIA_RESOLUTION_HIGH }),
              abortSignal: relogio ? (sinal ? AbortSignal.any([sinal, relogio]) : relogio) : sinal,
            },
          });
          config.uso?.consulta(modelo);
          if (modelo !== config.modelo) config.aoTrocarModelo?.(modelo);
          return lerJson(resposta.text);
        } catch (erro) {
          if (relogio?.aborted && !sinal?.aborted) throw new ErroDemorou(Math.round(limiteMs! / 1000));
          avisarCota(config.uso, modelo, erro);
          const { motivo } = explicarErroGemini(erro);
          if (!TROCAR_MODELO.has(motivo)) throw erro;
          if (motivo !== "sobrecarregado") {
            descartados.set(modelo, erro);
            erros.push(erro);
            break;
          }
          if (t === tentativas - 1) {
            erros.push(erro);
            lotadoAte.set(modelo, Date.now() + descanso);
          } else {
            const espera = esperas[Math.min(t, esperas.length - 1)] ?? 0;
            aoEsperar?.(modelo, espera);
            await new Promise((r) => setTimeout(r, espera));
          }
        }
      }
    }
    // `erros` já está na ordem da cadeia: o do modelo escolhido vem primeiro.
    throw erroPrincipal(erros);
  };
}

export function criarAnalisadorGemini(config: ConfigGemini): Analisador {
  const ai = new GoogleGenAI({ apiKey: config.chave });
  const espera = config.esperaArquivoMs ?? 2000;
  /** arquivoId → Part já enviado (o mesmo PDF não sobe duas vezes). */
  const enviados = new Map<string, Promise<Part>>();

  /** PDF anotado de outra rodada que ainda está ativo no Google (expirou ou é de outra chave: null). */
  async function pdfJaEnviado(arquivo: ArquivoEntrada): Promise<Part | null> {
    try {
      const salvo = await config.envios?.ler(arquivo.id);
      if (!salvo) return null;
      const f = await ai.files.get({ name: salvo.name });
      return f.state === "ACTIVE" && f.uri ? createPartFromUri(f.uri, f.mimeType ?? arquivo.mime) : null;
    } catch {
      return null;
    }
  }

  /** Reaproveita o PDF já enviado; senão sobe, espera processar e anota. */
  async function obterPdf(arquivo: ArquivoEntrada, sinal?: AbortSignal): Promise<Part> {
    const reaproveitado = await pdfJaEnviado(arquivo);
    if (reaproveitado) return reaproveitado;
    const envio = await enviarPdf(arquivo, sinal);
    await config.envios?.gravar(arquivo.id, envio).catch(() => {}); // anotar é só economia: falhar não para a análise
    return createPartFromUri(envio.uri, envio.mimeType);
  }

  /** Sobe o PDF e espera o Gemini terminar de processar. */
  async function enviarPdf(arquivo: ArquivoEntrada, sinal?: AbortSignal): Promise<EnvioGemini> {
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
    return { name: f.name!, uri: f.uri, mimeType: f.mimeType ?? arquivo.mime };
  }

  /** Partes de todos os arquivos: PDF por referência, foto pela página renderizada. */
  async function partesDosArquivos(entrada: EntradaAnalise, sinal?: AbortSignal): Promise<Part[]> {
    return Promise.all(
      entrada.arquivos.map(async (arquivo) => {
        if (arquivo.mime === "application/pdf") {
          if (!enviados.has(arquivo.id)) {
            const envio = obterPdf(arquivo, sinal);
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

  const pedidor = criarPedidorGemini(config, ai);
  const limites = { ...LIMITES_ANALISE_MS, ...config.limitesMs };
  const pedir = (operacao: keyof Analisador, partes: Part[], texto: string, schema: z.ZodType, sinal?: AbortSignal) =>
    pedidor({ contents: createUserContent([...partes, texto]), schema, sinal, limiteMs: limites[operacao], altaResolucao: operacao !== "mapear" });

  return {
    async mapear(entrada, sinal) {
      return pedir("mapear", await partesDosArquivos(entrada, sinal), instrucaoMapa(entrada.arquivos), mapaSchema, sinal);
    },

    async extrair(entrada, bloco, sinal) {
      // Só os arquivos das páginas do bloco e do quadro de esquadrias (num projeto de fotos,
      // mandar todas em cada consulta pesava no limite por minuto e deixava mais lento).
      const ids = new Set([...bloco.paginas, ...bloco.contexto].map((p) => p.arquivoId));
      const doBloco = { ...entrada, arquivos: entrada.arquivos.filter((a) => ids.has(a.id)) };
      return pedir(
        "extrair",
        await partesDosArquivos(doBloco, sinal),
        instrucaoExtracao(doBloco.arquivos, bloco, entrada.medidasTipicas, entrada.correcoes, entrada.memorias),
        extracaoSchema,
        sinal,
      );
    },

    async localizar(lote, sinal) {
      // Cada página vai rotulada ("Imagem 1", "Imagem 2"...) para a resposta dizer de qual é a caixa.
      const partes = await Promise.all(
        lote.map(async ({ pagina }, i): Promise<Part[]> => [
          { text: `Imagem ${i + 1}` },
          createPartFromBase64(await paraBase64(pagina.imagem), pagina.imagem.type || "image/webp"),
        ]),
      );
      return pedir("localizar", partes.flat(), instrucaoLocalizar(lote.map((p) => p.codigos)), caixasSchema, sinal);
    },
  };
}
