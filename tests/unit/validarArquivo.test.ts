/**
 * Validação dos arquivos enviados: formato aceito e limite de 50 MB do Gemini.
 */
import { describe, expect, it } from "vitest";
import { validarArquivo } from "../../src/app/novo/validarArquivo";

const arquivo = (nome: string, tipo: string, mb: number) => {
  const f = new File(["x"], nome, { type: tipo });
  Object.defineProperty(f, "size", { value: mb * 1024 * 1024 });
  return f;
};

describe("validarArquivo", () => {
  it("aceita PDF de 10 MB", () => {
    expect(validarArquivo(arquivo("planta.pdf", "application/pdf", 10))).toEqual({ ok: true });
  });

  it("aceita fotos JPG, PNG e WebP", () => {
    for (const [nome, tipo] of [["a.jpg", "image/jpeg"], ["a.png", "image/png"], ["a.webp", "image/webp"]]) {
      expect(validarArquivo(arquivo(nome!, tipo!, 2)).ok).toBe(true);
    }
  });

  it("reconhece PDF pela extensão quando o navegador não informa o tipo", () => {
    expect(validarArquivo(arquivo("PLANTA.PDF", "", 1)).ok).toBe(true);
  });

  it("recusa PDF acima de 50 MB, dizendo o limite", () => {
    const r = validarArquivo(arquivo("grande.pdf", "application/pdf", 51));
    expect(r).toEqual({ ok: false, motivo: "Arquivo acima de 50 MB, o limite do Gemini. Divida o PDF em partes." });
  });

  it("recusa DWG e outros formatos", () => {
    const r = validarArquivo(arquivo("projeto.dwg", "application/acad", 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/PDF, JPG, PNG ou WebP/);
  });

  it("recusa HEIC de iPhone orientando a converter", () => {
    const r = validarArquivo(arquivo("IMG_001.HEIC", "image/heic", 3));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/JPG/);
  });
});
