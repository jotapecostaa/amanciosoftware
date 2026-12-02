/**
 * PDFs já enviados ao Google (Files API), por arquivo do projeto: na próxima rodada da
 * análise o mesmo PDF não sobe de novo. O Google apaga o arquivo em 48 h; o analisador
 * confere com `files.get` antes de usar. Fica fora do backup (só vale nesta chave).
 */
import { banco } from "../db/banco";
import type { EnvioGemini, GuardaEnvios } from "./gemini";

export const AJUSTE_ENVIOS = "gemini.envios";

type Envios = Record<string, EnvioGemini>;

const ler = async (): Promise<Envios> => ((await banco.ajustes.get(AJUSTE_ENVIOS))?.valor as Envios | undefined) ?? {};

export const guardaEnviosGemini: GuardaEnvios = {
  ler: async (arquivoId) => (await ler())[arquivoId],
  gravar: (arquivoId, envio) =>
    banco.transaction("rw", banco.ajustes, async () => {
      await banco.ajustes.put({ chave: AJUSTE_ENVIOS, valor: { ...(await ler()), [arquivoId]: envio } });
    }),
};

/** Lista sem os arquivos dados (projeto excluído). */
export function semOsArquivos(envios: Envios, arquivoIds: string[]): Envios {
  const fora = new Set(arquivoIds);
  return Object.fromEntries(Object.entries(envios).filter(([id]) => !fora.has(id)));
}
