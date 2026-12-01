// @vitest-environment node
/**
 * Implementação Gemini com o SDK simulado (sem rede): como os arquivos e o
 * formato fixo de resposta são enviados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.fn();
const get = vi.fn();
const generateContent = vi.fn();
const getModelo = vi.fn();

vi.mock("@google/genai", async (original) => {
  const real = await original<typeof import("@google/genai")>();
  return {
    ...real,
    GoogleGenAI: class {
      files = { upload, get };
      models = { generateContent, get: getModelo };
    },
  };
});

const { criarAnalisadorGemini, testarChaveGemini } = await import("../../src/lib/analise/gemini");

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
  upload.mockResolvedValue({ name: "files/1", uri: "https://gemini/files/1", mimeType: "application/pdf", state: "ACTIVE" });
  generateContent.mockResolvedValue({ text: '{"itens":[]}' });
});

describe("criarAnalisadorGemini", () => {
  it("envia o PDF uma vez só (reaproveita nas próximas chamadas) e a foto como imagem", async () => {
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    await ia.extrair(entrada, bloco);
    await ia.extrair(entrada, bloco);
    expect(upload).toHaveBeenCalledTimes(1);

    const pedido = generateContent.mock.calls[0]![0];
    const partes = pedido.contents.parts as { fileData?: { fileUri: string }; inlineData?: { mimeType: string } }[];
    expect(partes.some((p) => p.fileData?.fileUri === "https://gemini/files/1")).toBe(true);
    expect(partes.some((p) => p.inlineData?.mimeType === "image/webp")).toBe(true);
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

  it("devolve o JSON da resposta já convertido", async () => {
    generateContent.mockResolvedValue({ text: '{"caixas":[{"codigo":"J01","caixa":[1,2,3,4]}]}' });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    expect(await ia.localizar(entrada.paginas[0]!, ["J01"])).toEqual({ caixas: [{ codigo: "J01", caixa: [1, 2, 3, 4] }] });
  });

  it("resposta que não é JSON volta como null (o executar trata como inválida)", async () => {
    generateContent.mockResolvedValue({ text: "desculpe, não consegui" });
    const ia = criarAnalisadorGemini({ chave: "k", modelo: "m" });
    expect(await ia.extrair(entrada, bloco)).toBeNull();
  });
});

describe("testarChaveGemini", () => {
  it("chave e modelo válidos: ok", async () => {
    getModelo.mockResolvedValue({ name: "models/m" });
    expect(await testarChaveGemini("k", "m")).toEqual({ ok: true });
  });

  it("chave recusada: explica o motivo", async () => {
    getModelo.mockRejectedValue(Object.assign(new Error("API key not valid"), { status: 400 }));
    const r = await testarChaveGemini("k", "m");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/chave/i);
  });

  it("modelo inexistente: diz que o modelo não foi achado", async () => {
    getModelo.mockRejectedValue(Object.assign(new Error("not found"), { status: 404 }));
    const r = await testarChaveGemini("k", "modelo-errado");
    if (!r.ok) expect(r.motivo).toMatch(/modelo/i);
  });
});
