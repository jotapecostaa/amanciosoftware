/**
 * Backup do banco local em um arquivo JSON.
 *
 * Imagens e arquivos (Blob) viram texto base64 dentro do JSON e voltam a ser
 * Blob na importação. As chaves do Gemini e do Groq NÃO vão no backup: o arquivo pode ser
 * copiado para outro lugar, e a chave se digita de novo em Ajustes.
 *
 * Versão 2: a imagem de cada página NÃO vai (é a maior parte do peso e sai de novo
 * do PDF ou da foto original, que vão). Na importação ela é refeita, com a mesma
 * largura; escala da régua e recortes ficam. Backup da versão 1 continua entrando.
 * O arquivo é montado em pedaços (uma linha de cada vez), sem um texto gigante só.
 */
import { base64ParaBlob, blobParaBase64 } from "../arquivos/base64";
import { banco, type ArquivoSalvo } from "./banco";

const ASSINATURA = "amancio-scan-backup";
const VERSAO = 2;

/** Imagem de cada página (número → imagem) refeita a partir do arquivo original. */
export type RefazerPaginas = (arquivo: ArquivoSalvo) => Promise<Map<number, Blob>>;

/** No app: PDF pelo pdfjs (mesma largura da tela Novo), foto pelo mesmo redimensionamento. */
const refazerPaginasReal: RefazerPaginas = async (arquivo) => {
  const imagens = new Map<number, Blob>();
  if (arquivo.mime === "application/pdf") {
    const { renderizarPaginas } = await import("../pdf/renderizar");
    for await (const p of renderizarPaginas(arquivo.blob)) imagens.set(p.numero, p.imagem);
  } else {
    const { imagemDeFoto } = await import("../pdf/imagem");
    imagens.set(1, (await imagemDeFoto(arquivo.blob)).imagem);
  }
  return imagens;
};
/** A chave (segurança) e o uso da cota (é deste computador) ficam fora. */
const CHAVES_FORA_DO_BACKUP = new Set(["gemini.chave", "groq.chave", "gemini.uso", "gemini.envios"]);

interface BlobSerializado {
  __blob: string;
  tipo: string;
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

/** Gera o arquivo de backup com todas as tabelas (páginas sem a imagem). */
export async function exportarBackup(): Promise<Blob> {
  const cabecalho = { assinatura: ASSINATURA, versao: VERSAO, exportadoEm: new Date().toISOString() };
  const pedacos: (string | Blob)[] = [`${JSON.stringify(cabecalho).slice(0, -1)},"tabelas":{`];
  for (const [i, tabela] of banco.tables.entries()) {
    pedacos.push(`${i ? "," : ""}${JSON.stringify(tabela.name)}:[`);
    let primeira = true;
    for (const linha of await tabela.toArray()) {
      if (tabela.name === "ajustes" && CHAVES_FORA_DO_BACKUP.has((linha as { chave: string }).chave)) continue;
      const salvar = tabela.name === "paginas" ? semImagem(linha as Record<string, unknown>) : linha;
      pedacos.push(`${primeira ? "" : ","}${JSON.stringify(await serializar(salvar))}`);
      primeira = false;
    }
    pedacos.push("]");
  }
  pedacos.push("}}");
  return new Blob(pedacos, { type: "application/json" });
}

function semImagem(pagina: Record<string, unknown>): Record<string, unknown> {
  const { imagem: _imagem, ...resto } = pagina;
  void _imagem;
  return resto;
}

/**
 * Substitui o banco pelo conteúdo do backup (a chave do Gemini é mantida).
 * Lança erro se o arquivo não for um backup do Amancio Scan.
 */
export async function importarBackup(arquivo: Blob, refazerPaginas: RefazerPaginas = refazerPaginasReal): Promise<{ projetos: number }> {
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
  const linhasDe = (nome: string) => desserializar(tabelas[nome] ?? []) as Record<string, unknown>[];
  // Páginas sem imagem (backup v2): refaz a partir do arquivo original ANTES de abrir a
  // transação (o banco fecha a transação se ela esperar por outra coisa).
  const paginas = linhasDe("paginas");
  const arquivosSemImagem = new Set(paginas.filter((p) => !(p.imagem instanceof Blob)).map((p) => p.arquivoId as string));
  for (const arq of linhasDe("arquivos") as unknown as ArquivoSalvo[]) {
    if (!arquivosSemImagem.has(arq.id)) continue;
    const imagens = await refazerPaginas(arq);
    for (const p of paginas) if (p.arquivoId === arq.id && !(p.imagem instanceof Blob)) p.imagem = imagens.get(p.numero as number);
  }

  await banco.transaction("rw", banco.tables, async () => {
    for (const tabela of banco.tables) {
      if (tabela.name === "ajustes") {
        await tabela.where("chave").noneOf([...CHAVES_FORA_DO_BACKUP]).delete();
      } else {
        await tabela.clear();
      }
      await tabela.bulkPut(tabela.name === "paginas" ? paginas : linhasDe(tabela.name));
    }
  });
  return { projetos: (tabelas.projetos ?? []).length };
}
