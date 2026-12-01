/**
 * Exportações para facilitar o lançamento no W.Vetro:
 *  - textoParaWVetro: uma linha por esquadria, para copiar e colar;
 *  - gerarCsv: planilha da relação (abre no Excel em português: ";" e BOM).
 * Medidas em mm, sem ponto de milhar (como se digita no W.Vetro).
 */
import { modeloWVetro } from "../dominio/modeloWVetro";
import { agruparPorTipo } from "../dominio/ordem";
import { ROTULO_TIPO, type Campo, type Esquadria, type Medida, type Projeto } from "../dominio/tipos";
import { ROTULO_REFERENCIA, ROTULO_SUPREMA } from "../formatos";
import { nomeArquivoRelacao } from "./nomes";

const PERSIANA = { sim: "sim", nao: "não" } as const;
const CONFIANCA = { alta: "alta", media: "média", baixa: "baixa" } as const;

function situacaoMedida(c: Campo<Medida>): string {
  if (c.status === "confirmado") return c.manual ? "editada" : "confirmada";
  if (c.status === "estimado") return `estimada${c.confianca ? ` (${CONFIANCA[c.confianca]})` : ""}`;
  return "a conferir";
}

const persiana = (e: Esquadria) => (e.persiana.valor ? PERSIANA[e.persiana.valor] : "não informada");

/** "J01 · janela de correr 2 folhas · 1200 x 1000 mm (vão) · 2 un. · Quarto 1 · Vidro: … · Persiana: não" */
export function textoParaWVetro(e: Esquadria): string {
  const m = e.medida.valor;
  const aviso = e.medida.status === "estimado" ? ", estimada: conferir" : e.medida.status === "conferir" ? ", conferir" : "";
  const partes = [
    e.codigo.valor ?? "sem código",
    modeloWVetro(e),
    m ? `${m.largura} x ${m.altura} mm (${ROTULO_REFERENCIA[m.referencia]}${aviso})` : "medida a conferir",
    e.quantidade.valor ? `${e.quantidade.valor} un.` : "qtd. a conferir",
    e.ambiente.valor,
    e.vidro.valor && `Vidro: ${e.vidro.valor}`,
    e.acabamento.valor && `Acabamento: ${e.acabamento.valor}`,
    `Persiana: ${persiana(e)}`,
  ];
  return partes.filter(Boolean).join(" · ");
}

/**
 * Célula CSV: protege ";", aspas e quebras de linha. Texto que começa com = + - @
 * ganha um apóstrofo na frente: senão o Excel lê como fórmula (mostra #NOME? ou
 * executa o que estiver escrito). Número não muda.
 */
const celula = (v: string | number | null | undefined) => {
  const bruto = v === null || v === undefined ? "" : String(v);
  const t = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${bruto}` : bruto;
  return /[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
};

const CABECALHO = [
  "Código", "Ambiente", "Tipo", "Modelo", "Qtd", "Largura (mm)", "Altura (mm)", "Medida de", "Situação da medida",
  "Vidro", "Acabamento", "Persiana", "Suprema", "Observações W.Vetro",
];

/** Planilha CSV da relação, na mesma ordem do PDF (por tipo e código). */
export function gerarCsv(_projeto: Projeto, itens: Esquadria[]): string {
  const linhas = agruparPorTipo(itens).flatMap((g) =>
    g.itens.map((e) =>
      [
        e.codigo.valor, e.ambiente.valor, e.tipo.valor ? ROTULO_TIPO[e.tipo.valor] : "", modeloWVetro(e), e.quantidade.valor,
        e.medida.valor?.largura, e.medida.valor?.altura, e.medida.valor ? ROTULO_REFERENCIA[e.medida.valor.referencia] : "",
        situacaoMedida(e.medida), e.vidro.valor, e.acabamento.valor, persiana(e), ROTULO_SUPREMA[e.suprema.resultado], e.observacoesWVetro,
      ]
        .map(celula)
        .join(";"),
    ),
  );
  const BOM = String.fromCharCode(0xfeff); // faz o Excel abrir em UTF-8 (acentos certos)
  return `${BOM}${[CABECALHO.join(";"), ...linhas].join("\r\n")}\r\n`;
}

export const nomeArquivoCsv = (projeto: Projeto) => nomeArquivoRelacao(projeto).replace(/\.pdf$/, ".csv");
