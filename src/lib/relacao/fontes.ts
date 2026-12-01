/**
 * Fonte do PDF da relação: DM Sans estática (400 e 600), a mesma família da tela.
 * Registrada uma vez só. Sem hifenização (palavras inteiras em português).
 */
import { Font } from "@react-pdf/renderer";
import urlRegular from "@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff?url";
import urlSemibold from "@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff?url";

export const FAMILIA_PDF = "DM Sans";

let registrada = false;

/** Registra a fonte. Nos testes em Node, recebe caminhos de arquivo. */
export function registrarFontes(fontes: { regular: string; semibold: string } = { regular: urlRegular, semibold: urlSemibold }): void {
  if (registrada) return;
  Font.register({
    family: FAMILIA_PDF,
    fonts: [
      { src: fontes.regular, fontWeight: 400 },
      { src: fontes.semibold, fontWeight: 600 },
    ],
  });
  Font.registerHyphenationCallback((palavra) => [palavra]);
  registrada = true;
}
