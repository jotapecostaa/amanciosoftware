/**
 * Tela que não carregou porque o site foi atualizado com a aba aberta: os arquivos
 * antigos da tela saem do ar a cada publicação. Recarregar a página resolve. Para
 * não entrar em laço (internet caída), recarrega no máximo uma vez a cada 20 s.
 */
const CHAVE = "amancio.recarregouEm";
const INTERVALO_MS = 20_000;

/** O erro é de arquivo da tela que não baixou (Chrome, Firefox e Safari)? */
export const erroDeCarregamento = (erro: unknown) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload/i.test(String((erro as Error)?.message ?? erro));

/** Recarrega a página se não recarregou há pouco. Devolve se recarregou. */
export function recarregarUmaVez(): boolean {
  try {
    const ultima = Number(sessionStorage.getItem(CHAVE) ?? 0);
    if (Date.now() - ultima < INTERVALO_MS) return false;
    sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    return false; // sem sessionStorage não dá para evitar o laço: só mostra a tela de erro
  }
  location.reload();
  return true;
}
