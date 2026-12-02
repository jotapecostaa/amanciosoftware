/**
 * Espaço do navegador para os projetos. Sem pedir, o armazenamento é "provisório": se
 * o disco encher, o navegador pode apagar os dados do site sem avisar. Pedir o modo
 * permanente evita isso (Chrome e Edge decidem sozinhos; Firefox pergunta à pessoa).
 * Pedido ao salvar o primeiro projeto, não ao abrir o site.
 */

export interface Armazenamento {
  permanente: boolean;
  usadoBytes?: number;
  livreBytes?: number;
}

/** Pede o modo permanente (se ainda não tem). Devolve se ficou permanente. */
export async function pedirArmazenamentoPermanente(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

/** Situação atual: permanente ou não, e quanto o site usa / pode usar. */
export async function lerArmazenamento(): Promise<Armazenamento | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const [permanente, { usage, quota }] = await Promise.all([navigator.storage.persisted?.() ?? false, navigator.storage.estimate()]);
    return { permanente, usadoBytes: usage, livreBytes: quota !== undefined && usage !== undefined ? quota - usage : undefined };
  } catch {
    return null;
  }
}

/** 1.234.567 bytes → "1,2 MB"; acima de 1 GB, "1,5 GB". */
export function tamanho(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
  return `${(bytes / 1024 ** 2).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}
