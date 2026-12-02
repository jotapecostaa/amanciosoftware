// @vitest-environment node
/**
 * Implementação Gemini com o SDK simulado (sem rede): como os arquivos e o
 * formato fixo de resposta são enviados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.fn();
const get = vi.fn();
const generateContent = vi.fn();
const listar = vi.fn();
/** Modelos que a chave "tem" no Google (models.list), como o SDK devolve. */
const modelosDaChave = (nomes: string[]) =>
  (async function* () {
    for (const n of nomes) yield { name: `models/${n}`, supportedActions: ["generateContent"] };
  })();

vi.mock("@google/genai", async (original) => {
  const real = await original<typeof import("@google/genai")>();
  return {
    ...real,
    GoogleGenAI: class {
      files = { upload, get };
      models = { generateContent, list: listar };
    },
  };
});

const { criarAnalisadorGemini, criarPedidorGemini, escolherReservas, testarChaveGemini } = await import("../../src/lib/analise/gemini");
const { z } = await import("zod");

describe("escolherReservas (modelos Flash que a chave tem)", () => {
  it("só Flash estáveis, do mais novo para o mais antigo, sem Lite/preview/TTS e sem o escolhido", () => {
    const nomes = ["gemini-2.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.8-flash-tts", "gemini-4-hydrogen", "gemini-flash-latest", "gemini-10.1-flash"];
    expect(escolherReservas(nomes, "gemini-3.8-flash")).toEqual(["gemini-10.1-flash", "gemini-3.6-flash", "gemini-2.5-flash"]);
  });
});

const entrada = {
  arquivos: [
    { id: "pdf1", nome: "planta.pdf", mime: "application/pdf", blob: new Blob(["%PDF"]) },
    { id: "foto1", nome: "foto.jpg", mime: "image/jpeg", blob: new Blob(["jpg"]) },
  ],
  paginas: [
    { arquivoId: "pdf1", numero: 1, imagem: new Blob(["p1"], { type: "image/webp" }) },
    { arquivoId: "foto1", numero: 1, imagem: new Blob(["f1"], { type: "image/webp" }) },
  ],
};
const bloco = { id: "b", paginas: [{ arquivoId: "pdf1", pagina: 1 }], contexto: [] };

beforeEach(() => {
  vi.clearAllMocks();
  listar.mockImplementation(async () => modelosDaChave(["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-embedding-2"]));
  upload.mockResolvedValue({ name: "files/1", uri: "https://gemini/files/1", mimeType: "application/pdf", state: "ACTIVE" });
  generateContent.mockResolvedValue({ text: '{"itens":[]}' });
});

describe("criarAnalisadorGemini", () => {
  it("envia o PDF uma vez só (reaproveita nas próximas chamadas) e a foto como imagem", async () => {
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    await ia.extrair(entrada, bloco);
    await ia.extrair(entrada, bloco);
    expect(upload).toHaveBeenCalledTimes(1);

    await ia.mapear(entrada);
    const pedido = generateContent.mock.calls[2]![0];
    const partes = pedido.contents.parts as { fileData?: { fileUri: string }; inlineData?: { mimeType: string } }[];
    expect(partes.some((p) => p.fileData?.fileUri === "https://gemini/files/1")).toBe(true);
    expect(partes.some((p) => p.inlineData?.mimeType === "image/webp")).toBe(true);
  });

  it("na leitura de um bloco vão só os arquivos das páginas dele (e do quadro), não o projeto inteiro", async () => {
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    type Parte = { fileData?: unknown; inlineData?: unknown };
    await ia.extrair(entrada, bloco); // só páginas do PDF
    const soPdf = generateContent.mock.calls[0]![0].contents.parts as Parte[];
    expect(soPdf.some((p) => p.fileData)).toBe(true);
    expect(soPdf.some((p) => p.inlineData)).toBe(false);

    await ia.extrair(entrada, { id: "f", paginas: [{ arquivoId: "foto1", pagina: 1 }], contexto: [{ arquivoId: "pdf1", pagina: 1 }] });
    const comQuadro = generateContent.mock.calls[1]![0].contents.parts as Parte[];
    expect(comQuadro.some((p) => p.inlineData)).toBe(true);
    expect(comQuadro.some((p) => p.fileData)).toBe(true); // o quadro de esquadrias vai junto
  });

  it("PDF já enviado antes (outra rodada, mesmo dia): confere no Google e reaproveita, sem subir de novo", async () => {
    const gravados = new Map<string, unknown>([["pdf1", { name: "files/9", uri: "u9", mimeType: "application/pdf" }]]);
    const envios = { ler: async (id: string) => gravados.get(id) as never, gravar: vi.fn(async () => {}) };
    get.mockResolvedValueOnce({ name: "files/9", uri: "u9", mimeType: "application/pdf", state: "ACTIVE" });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m", envios });
    await ia.extrair(entrada, bloco);
    expect(get).toHaveBeenCalledWith({ name: "files/9" });
    expect(upload).not.toHaveBeenCalled();
    const partes = generateContent.mock.calls[0]![0].contents.parts as { fileData?: { fileUri: string } }[];
    expect(partes.some((p) => p.fileData?.fileUri === "u9")).toBe(true);
  });

  it("PDF guardado que expirou (ou é de outra chave): sobe de novo e guarda o novo", async () => {
    const envios = { ler: async () => ({ name: "files/velho", uri: "uv", mimeType: "application/pdf" }), gravar: vi.fn(async () => {}) };
    get.mockRejectedValueOnce(Object.assign(new Error("not found"), { status: 404 }));
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m", envios });
    await ia.extrair(entrada, bloco);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(envios.gravar).toHaveBeenCalledWith("pdf1", { name: "files/1", uri: "https://gemini/files/1", mimeType: "application/pdf" });
  });

  it("pede resposta em JSON com o formato fixo, sem a chave $schema", async () => {
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-x" });
    await ia.extrair(entrada, bloco);
    const pedido = generateContent.mock.calls[0]![0];
    expect(pedido.model).toBe("gemini-x");
    expect(pedido.config.responseMimeType).toBe("application/json");
    expect(pedido.config.responseJsonSchema.$schema).toBeUndefined();
    expect(pedido.config.responseJsonSchema.properties.itens).toBeDefined();
  });

  it("espera o arquivo terminar de processar no Gemini antes de usar", async () => {
    upload.mockResolvedValue({ name: "files/2", uri: "u2", mimeType: "application/pdf", state: "PROCESSING" });
    get.mockResolvedValueOnce({ name: "files/2", uri: "u2", state: "PROCESSING" }).mockResolvedValueOnce({ name: "files/2", uri: "u2", state: "ACTIVE" });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m", esperaArquivoMs: 1 });
    await ia.mapear(entrada);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("recorte: várias páginas numa consulta, cada imagem com o número e os códigos dela; devolve o JSON", async () => {
    generateContent.mockResolvedValue({ text: '{"caixas":[{"imagem":2,"codigo":"P01","caixa":[1,2,3,4]}]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    const lote = [
      { pagina: entrada.paginas[0]!, codigos: ["J01", "J02"] },
      { pagina: entrada.paginas[1]!, codigos: ["P01"] },
    ];
    expect(await ia.localizar(lote)).toEqual({ caixas: [{ imagem: 2, codigo: "P01", caixa: [1, 2, 3, 4] }] });
    expect(generateContent).toHaveBeenCalledTimes(1);
    const partes = generateContent.mock.calls[0]![0].contents.parts as { text?: string; inlineData?: unknown }[];
    expect(partes.filter((p) => p.inlineData)).toHaveLength(2);
    const textos = partes.flatMap((p) => p.text ?? []).join(" ");
    expect(textos).toContain("Imagem 1: J01, J02");
    expect(textos).toContain("Imagem 2: P01");
  });

  const cheio = () => Object.assign(new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand."}}'), { status: 503 });
  const semEspera = { esperasLotadoMs: [0, 0] };

  it("503 passageiro: espera e tenta de novo o MESMO modelo (qualidade primeiro)", async () => {
    generateContent.mockRejectedValueOnce(cheio()).mockResolvedValue({ text: '{"itens":[]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    expect(await ia.extrair(entrada, bloco)).toEqual({ itens: [] });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["gemini-3.8-flash", "gemini-3.8-flash"]);
  });

  it("lotado depois das esperas: usa outro Flash e as próximas consultas vão direto nele (teste real: cada 503 leva até 75 s)", async () => {
    generateContent.mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockResolvedValue({ text: '{"itens":[]}' });
    const trocas: string[] = [];
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera, aoTrocarModelo: (m) => trocas.push(m) });
    await ia.extrair(entrada, bloco);
    await ia.extrair(entrada, bloco);
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["gemini-3.8-flash", "gemini-3.8-flash", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.6-flash"]);
    expect(trocas).toEqual(["gemini-3.6-flash", "gemini-3.6-flash"]);
  });

  it("passado o descanso do lotado, volta ao modelo escolhido (o melhor)", async () => {
    generateContent.mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockResolvedValue({ text: '{"itens":[]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera, descansoLotadoMs: 0 });
    await ia.extrair(entrada, bloco);
    await ia.extrair(entrada, bloco);
    expect(generateContent.mock.calls.map((c) => c[0].model).at(-1)).toBe("gemini-3.8-flash");
  });

  it("todos lotados e no descanso: ninguém some da fila, tenta na ordem normal (sem as esperas longas)", async () => {
    generateContent.mockRejectedValue(cheio());
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 503 });
    generateContent.mockClear();
    generateContent.mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockResolvedValue({ text: '{"itens":[]}' });
    expect(await ia.extrair(entrada, bloco)).toEqual({ itens: [] });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["gemini-3.8-flash", "gemini-3.8-flash", "gemini-3.6-flash"]);
  });

  it("extrair e localizar leem em resolução alta (rótulos J1/P2 são pequenos); o mapa não precisa", async () => {
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash" });
    await ia.mapear(entrada);
    await ia.extrair(entrada, bloco);
    await ia.localizar([{ pagina: entrada.paginas[0]!, codigos: ["J1"] }]);
    expect(generateContent.mock.calls.map((c) => c[0].config.mediaResolution)).toEqual([undefined, "MEDIA_RESOLUTION_HIGH", "MEDIA_RESOLUTION_HIGH"]);
  });

  it("nunca cai para o Flash-Lite (menos preciso); todos cheios: sobe o 503 para a fila", async () => {
    generateContent.mockRejectedValue(cheio());
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 503 });
    const modelos = generateContent.mock.calls.map((c) => c[0].model);
    expect(modelos).not.toContain("gemini-3.5-flash-lite");
    expect(new Set(modelos)).toEqual(new Set(["gemini-3.8-flash", "gemini-3.6-flash"]));
  });

  it("mostra o erro que importa: o principal lotado, não o 'não existe' de uma reserva", async () => {
    listar.mockImplementation(async () => modelosDaChave(["gemini-3.8-flash", "gemini-2.5-flash"]));
    generateContent.mockImplementation(async ({ model }: { model: string }) => {
      throw model === "gemini-2.5-flash" ? Object.assign(new Error("models/gemini-2.5-flash is no longer available to new users"), { status: 404 }) : cheio();
    });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 503 });
  });

  it("sem conseguir listar os modelos: usa as reservas de fábrica", async () => {
    listar.mockRejectedValue(new Error("rede"));
    generateContent.mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockRejectedValueOnce(cheio()).mockResolvedValue({ text: '{"itens":[]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    await ia.extrair(entrada, bloco);
    expect(generateContent.mock.calls.at(-1)![0].model).toBe("gemini-3.6-flash");
  });

  it("modelo sem cota no grátis: sai da lista nesta análise (não insiste a cada consulta)", async () => {
    const semCota = Object.assign(new Error("Quota exceeded, limit: 0"), { status: 429 });
    generateContent.mockRejectedValueOnce(semCota).mockResolvedValue({ text: '{"itens":[]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", ...semEspera });
    await ia.extrair(entrada, bloco);
    await ia.extrair(entrada, bloco);
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual(["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.6-flash"]);
  });

  it("chave inválida não troca de modelo", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("API key not valid"), { status: 400 }));
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash" });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 400 });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("resposta que não é JSON volta como null (o executar trata como inválida)", async () => {
    generateContent.mockResolvedValue({ text: "desculpe, não consegui" });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    expect(await ia.extrair(entrada, bloco)).toBeNull();
  });
});

describe("testarChaveGemini", () => {
  const erro = (status: number, mensagem: string) => Object.assign(new Error(mensagem), { status });

  it("chave e modelo válidos: ok, sem trocar de modelo", async () => {
    generateContent.mockResolvedValue({ text: "ok" });
    expect(await testarChaveGemini("k", "gemini-3.8-flash")).toEqual({ ok: true, modelo: "gemini-3.8-flash", trocou: false });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("chave recusada: explica e não tenta outros modelos", async () => {
    generateContent.mockRejectedValue(erro(400, '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","details":[{"reason":"API_KEY_INVALID"}]}}'));
    const r = await testarChaveGemini("k", "gemini-3.8-flash");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erro.motivo).toBe("chave_invalida");
      expect(r.erro.detalhe).toBe("API key not valid. Please pass a valid API key.");
    }
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("modelo sem cota no grátis: acha o próximo modelo grátis que funciona", async () => {
    generateContent
      .mockRejectedValueOnce(erro(404, "models/gemini-flash-latest is not found"))
      .mockRejectedValueOnce(erro(429, "Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: gemini-3.8-flash"))
      .mockResolvedValueOnce({ text: "ok" });
    const r = await testarChaveGemini("k", "gemini-flash-latest");
    expect(r).toEqual({ ok: true, modelo: "gemini-3.6-flash", trocou: true, motivoTroca: "modelo_inexistente" });
  });

  it("modelo escolhido cheio no teste: diz que outro funcionou, mas mantém a escolha", async () => {
    generateContent.mockRejectedValueOnce(erro(503, "This model is currently experiencing high demand.")).mockResolvedValueOnce({ text: "ok" });
    const r = await testarChaveGemini("k", "gemini-3.8-flash");
    expect(r).toEqual({ ok: true, modelo: "gemini-3.6-flash", trocou: true, motivoTroca: "sobrecarregado" });
  });

  it("nenhum modelo funciona: devolve o erro do modelo escolhido", async () => {
    generateContent.mockRejectedValue(erro(404, "not found"));
    const r = await testarChaveGemini("k", "modelo-errado");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro.texto).toMatch(/"modelo-errado"/);
  });
});

describe("sem nenhum modelo sobrando", () => {
  it("todos sem cota: na consulta seguinte devolve o erro de cota (não um erro vazio)", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("Quota exceeded, limit: 0"), { status: 429 }));
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", esperasLotadoMs: [0, 0] });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 429 });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ status: 429 });
  });
});

describe("criarPedidorGemini (usado pelo Deca)", () => {
  it("manda a conversa como está e a instrução de sistema, com resposta em JSON", async () => {
    generateContent.mockResolvedValue({ text: '{"resposta":"oi","acoes":[]}' });
    const pedir = criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash" });
    const conversa = [{ role: "user", parts: [{ text: "oi" }] }];
    expect(await pedir({ contents: conversa, schema: z.object({ resposta: z.string() }), sistema: "Você é o Deca" })).toEqual({ resposta: "oi", acoes: [] });
    const pedido = generateContent.mock.calls[0]![0];
    expect(pedido.contents).toEqual(conversa);
    expect(pedido.config.systemInstruction).toBe("Você é o Deca");
    expect(pedido.config.responseMimeType).toBe("application/json");
  });

  it("avisa cada consulta respondida (por modelo) e o erro de cota, para mostrar o uso do dia", async () => {
    const cotaDia = Object.assign(new Error('{"error":{"details":[{"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier","quotaValue":"250"}]}]}}'), { status: 429 });
    generateContent.mockRejectedValueOnce(cotaDia).mockResolvedValue({ text: "{}" });
    const uso = { consulta: vi.fn(), erroDeCota: vi.fn() };
    const pedir = criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash", uso });
    await pedir({ contents: "oi", schema: z.object({}) });
    expect(uso.erroDeCota).toHaveBeenCalledWith("gemini-3.8-flash", cotaDia.message);
    expect(uso.consulta.mock.calls).toEqual([["gemini-3.6-flash"]]); // a reserva respondeu
  });

  it("conversa rápida: pede pouco raciocínio (thinkingLevel LOW) aos Gemini 3+, e não aos 2.5 (não aceitam)", async () => {
    generateContent.mockResolvedValue({ text: "{}" });
    await criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash" })({ contents: "oi", schema: z.object({}), rapido: true });
    expect(generateContent.mock.calls[0]![0].config.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    await criarPedidorGemini({ chave: "k", modelo: "gemini-2.5-flash" })({ contents: "oi", schema: z.object({}), rapido: true });
    expect(generateContent.mock.calls[1]![0].config.thinkingConfig).toBeUndefined();
    await criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash" })({ contents: "oi", schema: z.object({}) }); // análise: padrão do Google
    expect(generateContent.mock.calls[2]![0].config.thinkingConfig).toBeUndefined();
  });

  it("Google que não responde: para no limite de tempo com erro claro (não fica 'Pensando…' para sempre)", async () => {
    generateContent.mockImplementation(({ config }: { config: { abortSignal: AbortSignal } }) => new Promise((_ok, falhar) => config.abortSignal.addEventListener("abort", () => falhar(new DOMException("aborted", "AbortError")))));
    const pedir = criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash" });
    await expect(pedir({ contents: "oi", schema: z.object({}), limiteMs: 30 })).rejects.toMatchObject({ name: "ErroDemorou" });
  });

  it("Google lotado: avisa quantos segundos vai esperar antes de tentar de novo", async () => {
    generateContent.mockRejectedValueOnce(Object.assign(new Error("high demand"), { status: 503 })).mockResolvedValue({ text: "{}" });
    const aoEsperar = vi.fn();
    await criarPedidorGemini({ chave: "k", modelo: "gemini-3.8-flash", esperasLotadoMs: [5] })({ contents: "oi", schema: z.object({}), aoEsperar });
    expect(aoEsperar).toHaveBeenCalledWith("gemini-3.8-flash", 5);
  });

  it("análise: consulta que não volta para no tempo limite com erro claro (ErroDemorou)", async () => {
    generateContent.mockImplementation(({ config }: { config: { abortSignal: AbortSignal } }) => new Promise((_ok, falhar) => config.abortSignal.addEventListener("abort", () => falhar(new DOMException("aborted", "AbortError")))));
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "gemini-3.8-flash", limitesMs: { extrair: 30 } });
    await expect(ia.extrair(entrada, bloco)).rejects.toMatchObject({ name: "ErroDemorou" });
  });
});
