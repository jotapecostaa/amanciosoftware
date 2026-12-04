/**
 * Desenho do modelo no estilo do W.Vetro (vista de frente), em SVG:
 *  - quadro cinza, vidro azul-claro, "F" nas partes fixas;
 *  - setas nas folhas de correr, V no maxim-ar (cantos de cima até o meio de baixo), linhas no basculante,
 *    triângulo na porta/janela de giro, caixa da persiana;
 *  - preenchimento: vidro, veneziana (lâminas), ripado (réguas em pé), lambri (réguas deitadas), chapa;
 *  - fachada/pele de vidro em grade de módulos (sem nº escrito: módulos de ~1 m pela medida);
 *  - bandeira em cima e peitoril embaixo, em módulos;
 *  - cotas de largura e altura (só quando há medida: sem medida não inventa número).
 * Proporção pela medida real. Usado na revisão (como imagem) e no PDF (convertido em PNG).
 */
import { modeloWVetro } from "../dominio/modeloWVetro";
import type { Esquadria, Medida } from "../dominio/tipos";
import { mm } from "../formatos";
import { lerComposicao, type Abertura, type Composicao, type Preenchimento } from "./composicao";

const COR = {
  quadro: "#8b939c",
  quadroTraco: "#4b5563",
  vidro: "#cfe9f7",
  vidroTraco: "#6b7280",
  veneziana: "#d6dadf",
  chapa: "#c3c8ce",
  tinta: "#1f2937",
  cota: "#374151",
};

/** Caixa de desenho e margem das cotas (unidades do viewBox). */
const AREA = { largura: 200, altura: 150 };
const MARGEM = 6;
const ESPACO_COTA = 24;
const PERFIL = 3.5;

type Caixa = { x: number; y: number; w: number; h: number };
type Conteudo = "fixo" | "seta-dir" | "seta-esq" | "seta-dupla" | "maxim" | "basculante" | "giro" | "pivotante" | "camarao";

const n = (v: number) => Math.round(v * 10) / 10;

/** Fundo da folha com o preenchimento: lâminas (veneziana), réguas em pé (ripado), réguas deitadas (lambri). */
function preencher(c: Caixa, p: Preenchimento): string {
  const fundo = p === "vidro" ? COR.vidro : p === "chapa" ? COR.chapa : COR.veneziana;
  const base = `<rect data-preenchimento="${p}" x="${n(c.x)}" y="${n(c.y)}" width="${n(c.w)}" height="${n(c.h)}" fill="${fundo}" stroke="${COR.vidroTraco}" stroke-width="0.8"/>`;
  const passo = p === "veneziana" ? 3 : p === "ripado" ? 4 : p === "lambri" ? 5 : 0;
  if (!passo) return base;
  const riscos: string[] = [];
  if (p === "ripado") for (let x = c.x + passo; x < c.x + c.w - 1; x += passo) riscos.push(`M${n(x)} ${n(c.y + 1)}V${n(c.y + c.h - 1)}`);
  else for (let y = c.y + passo; y < c.y + c.h - 1; y += passo) riscos.push(`M${n(c.x + 1)} ${n(y)}H${n(c.x + c.w - 1)}`);
  return `${base}<path d="${riscos.join("")}" stroke="${COR.vidroTraco}" stroke-width="0.4"/>`;
}

function seta(c: Caixa, sentido: "dir" | "esq" | "dupla"): string {
  const y = c.y + c.h * 0.62;
  const tam = Math.min(c.w * 0.5, 22);
  const x1 = c.x + (c.w - tam) / 2;
  const x2 = x1 + tam;
  const ponta = (x: number, dir: 1 | -1) => `M${n(x - dir * 4)} ${n(y - 3)}L${n(x)} ${n(y)}L${n(x - dir * 4)} ${n(y + 3)}`;
  const pontas = sentido === "dir" ? ponta(x2, 1) : sentido === "esq" ? ponta(x1, -1) : `${ponta(x2, 1)}${ponta(x1, -1)}`;
  return `<path data-parte="seta" d="M${n(x1)} ${n(y)}H${n(x2)}${pontas}" fill="none" stroke="${COR.tinta}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function conteudo(c: Caixa, tipo: Conteudo, ladoDobradica: "esq" | "dir" = "esq"): string {
  const traco = `fill="none" stroke="${COR.tinta}" stroke-width="0.9"`;
  switch (tipo) {
    case "fixo": {
      const tam = Math.max(6, Math.min(12, c.h * 0.32, c.w * 0.45));
      return `<text data-parte="fixo" x="${n(c.x + c.w / 2)}" y="${n(c.y + c.h / 2 + tam * 0.35)}" font-family="Arial, Helvetica, sans-serif" font-size="${n(tam)}" font-weight="700" text-anchor="middle" fill="${COR.tinta}">F</text>`;
    }
    case "seta-dir":
      return seta(c, "dir");
    case "seta-esq":
      return seta(c, "esq");
    case "seta-dupla":
      return seta(c, "dupla");
    case "maxim":
      // Como no W.Vetro: as linhas saem dos cantos de cima e encontram-se no meio do lado de baixo.
      return `<path data-parte="maxim" d="M${n(c.x)} ${n(c.y)}L${n(c.x + c.w / 2)} ${n(c.y + c.h)}L${n(c.x + c.w)} ${n(c.y)}" ${traco} stroke-dasharray="3 2"/>`;
    case "basculante": {
      const linhas = [0.25, 0.5, 0.75].map((f) => `M${n(c.x)} ${n(c.y + c.h * f)}H${n(c.x + c.w)}`).join("");
      return `<path data-parte="basculante" d="${linhas}" ${traco}/>`;
    }
    case "giro":
    case "pivotante": {
      const xd = ladoDobradica === "esq" ? c.x : c.x + c.w;
      const xo = ladoDobradica === "esq" ? c.x + c.w : c.x;
      const meio = tipo === "pivotante" ? `M${n(c.x + c.w / 2)} ${n(c.y)}V${n(c.y + c.h)}` : "";
      return `<path data-parte="${tipo}" d="M${n(xo)} ${n(c.y)}L${n(xd)} ${n(c.y + c.h / 2)}L${n(xo)} ${n(c.y + c.h)}${meio}" ${traco} stroke-dasharray="3 2"/>`;
    }
    case "camarao":
      return `<path data-parte="camarao" d="M${n(c.x)} ${n(c.y)}L${n(c.x + c.w)} ${n(c.y + c.h / 2)}L${n(c.x)} ${n(c.y + c.h)}" ${traco} stroke-dasharray="3 2"/>`;
  }
}

/** O que vai em cada folha do módulo principal. */
function folhasPrincipais(comp: Composicao): Conteudo[] {
  const { abertura, folhas, fixas } = comp;
  const mapa: Partial<Record<Abertura, Conteudo>> = { maxim: "maxim", basculante: "basculante", fixa: "fixo", giro: "giro", pivotante: "pivotante", camarao: "camarao" };
  if (abertura !== "correr") return Array.from({ length: folhas }, () => mapa[abertura]!);

  // Correr: fixas nas pontas (metade de cada lado); móveis no meio.
  const esquerda = Math.floor(fixas / 2);
  const direita = fixas - esquerda;
  const moveis = folhas - fixas;
  return Array.from({ length: folhas }, (_, i): Conteudo => {
    if (i < esquerda || i >= folhas - direita) return "fixo";
    const j = i - esquerda; // posição entre as móveis
    if (fixas > 0) return j < moveis / 2 ? "seta-esq" : "seta-dir"; // abrem para o lado dos fixos
    if (j === 0) return "seta-dir";
    if (j === moveis - 1) return "seta-esq";
    return "seta-dupla";
  });
}

/** Módulos de bandeira/peitoril: mesma divisão das folhas (até 4). */
function modulos(tipo: "fixa" | "fixo" | "maxim" | "basculante", quantidade: number): Conteudo[] {
  const c: Conteudo = tipo === "maxim" ? "maxim" : tipo === "basculante" ? "basculante" : "fixo";
  return Array.from({ length: Math.max(1, Math.min(4, quantidade)) }, () => c);
}

/** Uma faixa de folhas lado a lado. Veneziana só nas folhas que abrem (o fixo fica de vidro); ripado, lambri e chapa em todas. */
function linha(caixa: Caixa, itens: Conteudo[], preenchimento: Preenchimento = "vidro", canto = false): string {
  const partes: string[] = [];
  const w = caixa.w / itens.length;
  itens.forEach((tipo, i) => {
    const folha: Caixa = { x: caixa.x + i * w + PERFIL / 2, y: caixa.y + PERFIL / 2, w: w - PERFIL, h: caixa.h - PERFIL };
    partes.push(preencher(folha, preenchimento === "veneziana" && tipo === "fixo" ? "vidro" : preenchimento));
    partes.push(conteudo(folha, tipo, i < itens.length / 2 ? "esq" : "dir"));
  });
  if (canto) {
    const x = caixa.x + caixa.w / 2;
    partes.push(`<path data-parte="canto" d="M${n(x)} ${n(caixa.y - 1)}V${n(caixa.y + caixa.h + 1)}" stroke="${COR.quadroTraco}" stroke-width="2.6"/>`);
  }
  return partes.join("");
}

function cotas(largura: number, altura: number, quadro: Caixa): string {
  const y = quadro.y + quadro.h + 9;
  const x = quadro.x + quadro.w + 9;
  const t = `stroke="${COR.cota}" stroke-width="0.6"`;
  const texto = (tx: number, ty: number, valor: string, girar = false) =>
    `<text x="${n(tx)}" y="${n(ty)}" font-family="Arial, Helvetica, sans-serif" font-size="8" text-anchor="middle" fill="${COR.cota}"${girar ? ` transform="rotate(-90 ${n(tx)} ${n(ty)})"` : ""}>${valor}</text>`;
  return `<g data-parte="cota">
<path d="M${n(quadro.x)} ${n(y)}H${n(quadro.x + quadro.w)}M${n(quadro.x)} ${n(y - 3)}v6M${n(quadro.x + quadro.w)} ${n(y - 3)}v6" ${t}/>
${texto(quadro.x + quadro.w / 2, y + 9, mm(largura))}
<path d="M${n(x)} ${n(quadro.y)}V${n(quadro.y + quadro.h)}M${n(x - 3)} ${n(quadro.y)}h6M${n(x - 3)} ${n(quadro.y + quadro.h)}h6" ${t}/>
${texto(x + 9, quadro.y + quadro.h / 2, mm(altura), true)}
</g>`;
}

/** Módulo de fachada: ~1 m quando o projeto não diz quantos (1.800 × 5.250 = 2 × 5). */
const MODULO_FACHADA = 1000;

/**
 * Pele de vidro: linhas de módulos fixos; os maxim-ar escritos ficam numa faixa no meio da altura
 * (o projeto raramente diz qual módulo é; a posição exata vai na observação para conferir).
 */
function grade(caixa: Caixa, colunas: number, linhas: number, maxim: number, preenchimento: Preenchimento): string {
  const h = caixa.h / linhas;
  let restantes = Math.min(maxim, colunas * linhas);
  const primeira = Math.max(0, Math.floor((linhas - Math.ceil(restantes / colunas)) / 2));
  return Array.from({ length: linhas }, (_, l) => {
    const itens = Array.from({ length: colunas }, (): Conteudo => (l >= primeira && restantes-- > 0 ? "maxim" : "fixo"));
    return linha({ x: caixa.x, y: caixa.y + l * h, w: caixa.w, h }, itens, preenchimento);
  }).join("");
}

/** SVG do modelo. `medida` null = proporção típica e sem cotas; `comCotas` false = sem cotas (PDF, onde a medida já está escrita ao lado). */
export function desenharEsquadria(comp: Composicao, medida: Pick<Medida, "largura" | "altura"> | null, comCotas = true): string {
  const L = medida?.largura ?? (comp.porta ? 1600 : comp.abertura === "maxim" ? 700 : 1500);
  const A = medida?.altura ?? (comp.porta ? 2100 : comp.abertura === "maxim" ? 700 : 1200);
  const escala = Math.min(AREA.largura / L, AREA.altura / A);
  const quadro: Caixa = { x: MARGEM, y: MARGEM, w: Math.max(30, L * escala), h: Math.max(30, A * escala) };
  const cotar = !!medida && comCotas;
  const largura = quadro.w + MARGEM * 2 + (cotar ? ESPACO_COTA : 0);
  const altura = quadro.h + MARGEM * 2 + (cotar ? ESPACO_COTA : 0);

  // Faixas de cima para baixo: persiana, bandeira, principal, peitoril.
  const interno: Caixa = { x: quadro.x + PERFIL, y: quadro.y + PERFIL, w: quadro.w - PERFIL * 2, h: quadro.h - PERFIL * 2 };
  const hPersiana = comp.persiana ? Math.max(6, interno.h * 0.1) : 0;
  const hBandeira = comp.bandeira ? interno.h * (comp.porta ? 0.2 : 0.25) : 0;
  const hPeitoril = comp.peitoril ? interno.h * (comp.abertura === "maxim" ? 0.45 : 0.3) : 0;
  const hPrincipal = interno.h - hPersiana - hBandeira - hPeitoril;
  let y = interno.y;
  const faixa = (h: number): Caixa => {
    const c = { x: interno.x, y, w: interno.w, h };
    y += h;
    return c;
  };

  const partes: string[] = [
    `<rect x="${n(quadro.x)}" y="${n(quadro.y)}" width="${n(quadro.w)}" height="${n(quadro.h)}" fill="${COR.quadro}" stroke="${COR.quadroTraco}" stroke-width="1"/>`,
  ];
  if (hPersiana) {
    const c = faixa(hPersiana);
    partes.push(`<rect data-parte="persiana" x="${n(c.x)}" y="${n(c.y)}" width="${n(c.w)}" height="${n(c.h - 1)}" fill="${COR.veneziana}" stroke="${COR.vidroTraco}" stroke-width="0.6"/>`);
  }
  const modulosDaFolha = Math.min(4, comp.folhas);
  if (hBandeira) partes.push(linha(faixa(hBandeira), modulos(comp.bandeira!, modulosDaFolha)));
  if (comp.grade) {
    const { colunas, linhas, maxim } = comp.grade;
    const porMedida = (v: number) => Math.max(1, Math.min(12, Math.round(v / MODULO_FACHADA)));
    partes.push(grade(faixa(hPrincipal), colunas ?? porMedida(L), linhas ?? porMedida(A), maxim, comp.preenchimento));
  } else partes.push(linha(faixa(hPrincipal), folhasPrincipais(comp), comp.preenchimento, comp.canto));
  if (hPeitoril) partes.push(linha(faixa(hPeitoril), modulos(comp.peitoril!, comp.abertura === "maxim" ? comp.folhas : modulosDaFolha)));
  if (cotar) partes.push(cotas(medida.largura, medida.altura, quadro));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(largura)} ${n(altura)}" width="${n(largura * 2)}" height="${n(altura * 2)}">${partes.join("")}</svg>`;
}

/** Desenho do modelo de um item: composição pelo nome do W.Vetro, proporção pela medida. */
export function desenhoDoItem(e: Esquadria, comCotas = true): string {
  return desenharEsquadria(lerComposicao(e.tipo.valor, modeloWVetro(e), e.persiana.valor === "sim", e.vidro.valor), e.medida.valor, comCotas);
}

/** O SVG como endereço de imagem (para <img>). */
export const urlDoDesenho = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
