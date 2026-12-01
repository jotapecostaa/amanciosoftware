/**
 * Conversão entre Blob e texto base64 (backup em JSON e envio de imagens à IA).
 * Funciona no navegador e no Node (testes).
 */

/** Blob → base64, em pedaços (não estoura a pilha com arquivos grandes). */
export async function blobParaBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

/** base64 → Blob do tipo informado. */
export function base64ParaBlob(base64: string, tipo: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}
