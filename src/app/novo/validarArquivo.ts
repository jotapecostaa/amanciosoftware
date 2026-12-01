/**
 * Confere se um arquivo pode entrar na análise: formato aceito e até 50 MB
 * (limite do Gemini por arquivo, conferido na documentação oficial).
 */

export const LIMITE_MB = 50;

const ACEITOS: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export type ResultadoValidacao = { ok: true } | { ok: false; motivo: string };

/** Tipo real do arquivo: o informado pelo navegador ou, sem ele, o da extensão. */
export function tipoDoArquivo(f: File): string {
  const extensao = f.name.split(".").pop()?.toLowerCase() ?? "";
  return f.type || ACEITOS[extensao] || "";
}

export function validarArquivo(f: File): ResultadoValidacao {
  const tipo = tipoDoArquivo(f);
  if (/heic|heif/i.test(tipo) || /\.(heic|heif)$/i.test(f.name)) {
    return { ok: false, motivo: "Foto HEIC (iPhone) não abre no navegador. Converta para JPG e envie de novo." };
  }
  if (!Object.values(ACEITOS).includes(tipo)) {
    return { ok: false, motivo: "Formato não aceito. Envie PDF, JPG, PNG ou WebP." };
  }
  if (f.size > LIMITE_MB * 1024 * 1024) {
    return { ok: false, motivo: `Arquivo acima de ${LIMITE_MB} MB, o limite do Gemini. Divida o PDF em partes.` };
  }
  return { ok: true };
}
