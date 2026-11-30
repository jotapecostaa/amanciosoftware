/**
 * Backup do banco local em um arquivo JSON.
 *
 * Imagens e arquivos (Blob) viram texto base64 dentro do JSON e voltam a ser
 * Blob na importação. A chave do Gemini NÃO vai no backup: o arquivo pode ser
 * copiado para outro lugar, e a chave se digita de novo em Ajustes.
 */
import { banco } from "./banco";

const ASSINATURA = "amancio-scan-backup";
const VERSAO = 1;
const CHAVES_FORA_DO_BACKUP = new Set(["gemini.chave"]);

interface BlobSerializado {
  __blob: string;
  tipo: string;
}

async function blobParaBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

function base64ParaBlob(base64: string, tipo: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

/** Troca todo Blob (em qualquer profundidade) por { __blob, tipo }. */
async function serializar(valor: unknown): Promise<unknown> {
  if (valor instanceof Blob) return { __blob: await blobParaBase64(valor), tipo: valor.type } satisfies BlobSerializado;
  if (Array.isArray(valor)) return Promise.all(valor.map(serializar));
  if (valor && typeof valor === "object") {
    const pares = await Promise.all(Object.entries(valor).map(async ([k, v]) => [k, await serializar(v)] as const));
    return Object.fromEntries(pares);
  }
  return valor;
}

/** Caminho inverso de `serializar`. */
function desserializar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(desserializar);
  if (valor && typeof valor === "object") {
    if ("__blob" in valor) {
      const b = valor as BlobSerializado;
      return base64ParaBlob(b.__blob, b.tipo);
    }
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, desserializar(v)]));
  }
  return valor;
}

/** Gera o arquivo de backup com todas as tabelas. */
export async function exportarBackup(): Promise<Blob> {
  const tabelas: Record<string, unknown> = {};
  for (const tabela of banco.tables) {
    let linhas = await tabela.toArray();
    if (tabela.name === "ajustes") linhas = linhas.filter((a: { chave: string }) => !CHAVES_FORA_DO_BACKUP.has(a.chave));
    tabelas[tabela.name] = await serializar(linhas);
  }
  const conteudo = { assinatura: ASSINATURA, versao: VERSAO, exportadoEm: new Date().toISOString(), tabelas };
  return new Blob([JSON.stringify(conteudo)], { type: "application/json" });
}

/**
 * Substitui o banco pelo conteúdo do backup (a chave do Gemini é mantida).
 * Lança erro se o arquivo não for um backup do Amancio Scan.
 */
export async function importarBackup(arquivo: Blob): Promise<{ projetos: number }> {
  let conteudo: { assinatura?: string; versao?: number; tabelas?: Record<string, unknown[]> };
  try {
    conteudo = JSON.parse(await arquivo.text());
  } catch {
    throw new Error("Arquivo inválido: não é um backup do Amancio Scan.");
  }
  if (conteudo.assinatura !== ASSINATURA || !conteudo.tabelas) {
    throw new Error("Arquivo inválido: não é um backup do Amancio Scan.");
  }

  const tabelas = conteudo.tabelas;
  await banco.transaction("rw", banco.tables, async () => {
    for (const tabela of banco.tables) {
      if (tabela.name === "ajustes") {
        await tabela.where("chave").noneOf([...CHAVES_FORA_DO_BACKUP]).delete();
      } else {
        await tabela.clear();
      }
      const linhas = desserializar(tabelas[tabela.name] ?? []) as object[];
      await tabela.bulkPut(linhas);
    }
  });
  return { projetos: (tabelas.projetos ?? []).length };
}
