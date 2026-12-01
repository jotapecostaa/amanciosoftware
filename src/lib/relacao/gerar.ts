/**
 * Gera o PDF da relação (Blob). Carregado sob demanda pela tela da Relação.
 */
import { pdf, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import type { Esquadria, Projeto } from "../dominio/tipos";
import { registrarFontes } from "./fontes";
import { RelacaoPdf } from "./RelacaoPdf";

/** Logo oficial servida pelo site (public/marca). */
export const LOGO_PDF = "/marca/logo-amancio.png";

/** Gera o PDF só com os itens da relação. `imagens`: por id do item (ver prepararImagens). */
export async function gerarRelacaoPdf(projeto: Projeto, itens: Esquadria[], imagens = new Map<string, string>(), logo = LOGO_PDF): Promise<Blob> {
  registrarFontes();
  // RelacaoPdf devolve um <Document>; o tipo do pdf() pede o elemento Document direto.
  const documento = createElement(RelacaoPdf, { projeto, itens, imagens, geradoEm: new Date(), logo }) as unknown as ReactElement<DocumentProps>;
  return pdf(documento).toBlob();
}
