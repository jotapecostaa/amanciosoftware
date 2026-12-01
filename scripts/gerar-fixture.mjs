/**
 * Gera tests/fixtures/projeto-ficticio.pdf: projeto de arquitetura FICTÍCIO,
 * sem nenhum dado de cliente, usado nos testes.
 *
 *  Página 1 — planta baixa com J01, J02, P01 e cotas;
 *  Página 2 — quadro de esquadrias (inclui P02 de madeira, que não deve entrar);
 *  Página 3 — "escaneada": só uma imagem PNG, sem texto selecionável.
 *
 * Uso: node scripts/gerar-fixture.mjs
 */
import { Document, Image, Line, Page, Rect, Svg, Text, View, renderToFile } from "@react-pdf/renderer";
import { createElement as h } from "react";
import { crc32, deflateSync } from "node:zlib";
import { mkdirSync } from "node:fs";

// ---------- PNG em tons de cinza, desenhado à mão (página escaneada) ----------

function png(largura, altura, pintar) {
  const linhas = Buffer.alloc((largura + 1) * altura);
  for (let y = 0; y < altura; y++) {
    linhas[y * (largura + 1)] = 0; // filtro "nenhum"
    for (let x = 0; x < largura; x++) linhas[y * (largura + 1) + 1 + x] = pintar(x, y);
  }
  const bloco = (tipo, dados) => {
    const t = Buffer.from(tipo, "ascii");
    const tamanho = Buffer.alloc(4);
    tamanho.writeUInt32BE(dados.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
    return Buffer.concat([tamanho, t, dados, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 0; // tons de cinza
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(linhas)),
    bloco("IEND", Buffer.alloc(0)),
  ]);
}

// Elevação de uma janela de correr 2 folhas (P03 na varanda), com "ruído" de scanner.
const dentro = (x, y, x1, y1, x2, y2, e) =>
  x >= x1 && x <= x2 && y >= y1 && y <= y2 && (x - x1 < e || x2 - x < e || y - y1 < e || y2 - y < e);
const imagemEscaneada = png(800, 600, (x, y) => {
  const ruido = ((x * 7919 + y * 104729) % 23) - 11;
  if (dentro(x, y, 150, 120, 650, 480, 6)) return 20;
  if (dentro(x, y, 170, 140, 405, 460, 3) || dentro(x, y, 395, 140, 630, 460, 3)) return 40;
  return 235 + ruido;
});

// ---------- Documento ----------

const s = {
  pagina: { padding: 36, fontSize: 10, fontFamily: "Helvetica" },
  titulo: { fontSize: 16, marginBottom: 12 },
  celula: { borderWidth: 0.5, borderColor: "#333", padding: 4 },
};

const QUADRO = [
  ["Código", "Tipo", "Ambiente", "L x A (m)", "Qtd", "Material", "Vidro"],
  ["J01", "Janela de correr 2 folhas", "Quarto 1", "1,20 x 1,00", "2", "Alumínio branco", "Incolor 4 mm"],
  ["J02", "Maxim-ar", "Banheiro", "0,60 x 0,60", "1", "Alumínio branco", "Mini boreal 4 mm"],
  ["P01", "Porta de correr 2 folhas", "Sala", "2,00 x 2,10", "1", "Alumínio branco", "Temperado 8 mm"],
  ["P02", "Porta de giro", "Lavabo", "0,70 x 2,10", "1", "Madeira", "—"],
];
const LARGURAS = [50, 150, 80, 70, 30, 100, 100];

const planta = h(
  Page,
  { size: "A4", orientation: "landscape", style: s.pagina },
  h(Text, { style: s.titulo }, "PLANTA BAIXA — Residência Exemplo (projeto fictício para testes)"),
  h(
    Svg,
    { width: 700, height: 420 },
    h(Rect, { x: 20, y: 20, width: 660, height: 380, stroke: "#000", strokeWidth: 3, fill: "none" }),
    h(Line, { x1: 300, y1: 20, x2: 300, y2: 400, stroke: "#000", strokeWidth: 2 }),
    h(Line, { x1: 300, y1: 220, x2: 680, y2: 220, stroke: "#000", strokeWidth: 2 }),
    h(Rect, { x: 440, y: 14, width: 90, height: 12, stroke: "#000", strokeWidth: 1, fill: "#fff" }),
    h(Rect, { x: 674, y: 290, width: 12, height: 45, stroke: "#000", strokeWidth: 1, fill: "#fff" }),
    h(Rect, { x: 90, y: 394, width: 150, height: 12, stroke: "#000", strokeWidth: 1, fill: "#fff" }),
  ),
  h(View, { style: { position: "absolute", left: 80, top: 130 } }, h(Text, null, "SALA")),
  h(View, { style: { position: "absolute", left: 470, top: 130 } }, h(Text, null, "QUARTO 1")),
  h(View, { style: { position: "absolute", left: 470, top: 330 } }, h(Text, null, "BANHEIRO")),
  h(View, { style: { position: "absolute", left: 470, top: 96 } }, h(Text, null, "J01 — 120x100")),
  h(View, { style: { position: "absolute", left: 610, top: 392 } }, h(Text, null, "J02 — 60x60")),
  h(View, { style: { position: "absolute", left: 140, top: 450 } }, h(Text, null, "P01 — 200x210")),
  h(View, { style: { position: "absolute", left: 60, top: 500 } }, h(Text, null, "Escala 1:50 — cotas em cm")),
);

const quadro = h(
  Page,
  { size: "A4", orientation: "landscape", style: s.pagina },
  h(Text, { style: s.titulo }, "QUADRO DE ESQUADRIAS"),
  ...QUADRO.map((linha, i) =>
    h(
      View,
      { key: i, style: { flexDirection: "row" } },
      ...linha.map((c, j) => h(Text, { key: j, style: { ...s.celula, width: LARGURAS[j], fontFamily: i === 0 ? "Helvetica-Bold" : "Helvetica" } }, c)),
    ),
  ),
  h(Text, { style: { marginTop: 12 } }, "Obs.: esquadrias de alumínio com persiana integrada somente em J01."),
);

const escaneada = h(
  Page,
  { size: "A4", orientation: "landscape", style: { padding: 36 } },
  h(Image, { src: { data: imagemEscaneada, format: "png" }, style: { width: 680, height: 510 } }),
);

mkdirSync("tests/fixtures", { recursive: true });
await renderToFile(h(Document, { title: "Projeto fictício" }, planta, quadro, escaneada), "tests/fixtures/projeto-ficticio.pdf");
console.log("ok: tests/fixtures/projeto-ficticio.pdf");
