/**
 * Avaliação da linha Suprema.
 *
 * Quem decide é a regra cadastrada (com fonte e data), nunca a IA.
 *  - Sem medida, sem tipo ou sem regra: "avaliar".
 *  - Só regras de fonte não confiável (não oficial): "avaliar", citando a referência.
 *  - Regra confiável: "atende" ou "não atende", explicando o porquê.
 *  - Medida estimada: o resultado vem com "medida estimada, conferir".
 *
 * Dois jeitos de regra:
 *  - limites fixos (largura/altura máximas), ex.: folha do maxim-ar até 900 × 900 mm;
 *  - curvas do "Diagrama de dimensões" do catálogo: para cada pressão de ensaio
 *    (kg/m²), a altura máxima em função da largura total. É assim que o catálogo
 *    técnico da Suprema dimensiona: quanto mais larga, mais baixa pode ser.
 * As regras de um tipo vão da mais leve para a mais reforçada; vale a primeira que passa.
 */
import { ROTULO_TIPO, type AvaliacaoSuprema, type Esquadria, type Tipo } from "../dominio/tipos";
import { normalizar } from "./texto";

export interface CurvaSuprema {
  /** Pressão de ensaio em kg/m². */
  pressao: number;
  /** [largura total, altura máxima] em mm, com a largura crescente. */
  pontos: [number, number][];
}

export interface RegraSuprema {
  id: string;
  tipo: Tipo;
  descricao: string;
  /** Perfis do caso (ex.: "SU-0040/0041"). */
  perfis?: string;
  /** Números de folhas a que a regra vale. Ausente = qualquer. */
  folhas?: number[];
  /** Limites em mm. Ausente = sem limite nessa dimensão. */
  larguraMax?: number;
  alturaMax?: number;
  /** Curvas do diagrama de dimensões (uma por pressão). */
  curvas?: CurvaSuprema[];
  fonte: string;
  /** Página da fonte. */
  pagina?: number;
  /** Data da fonte ou da consulta (AAAA-MM-DD). */
  data: string;
  /** false = fonte não oficial: só serve de referência. */
  confiavel: boolean;
  /** Observação da fonte (ex.: "não ultrapassar 70 kg por folha"). */
  obs?: string;
}

/** Pressão de ensaio usada quando a pessoa não escolheu outra (a menor curva do catálogo). */
export const PRESSAO_PADRAO = 80;

const mm = (n: number) => `${Math.round(n).toLocaleString("pt-BR")} mm`;

/** Texto dos limites fixos de uma regra, ex.: "altura até 1750 mm". */
function textoLimite(r: RegraSuprema): string {
  const partes: string[] = [];
  if (r.larguraMax) partes.push(`largura até ${r.larguraMax} mm`);
  if (r.alturaMax) partes.push(`altura até ${r.alturaMax} mm`);
  if (r.curvas?.length) partes.push("diagrama largura × altura por pressão");
  return partes.join(" e ");
}

const fonteDe = (r: RegraSuprema) => `${r.fonte}${r.pagina ? `, pág. ${r.pagina}` : ""}`;
const nomeDe = (r: RegraSuprema) => `${r.descricao}${r.perfis ? ` (${r.perfis})` : ""}`;

/**
 * Altura máxima na curva para a largura L (interpolação linear entre os pontos).
 * Largura menor que o primeiro ponto: vale a altura do primeiro ponto.
 * Largura maior que o último ponto: null (fora do diagrama).
 */
export function alturaMaxNaCurva(curva: CurvaSuprema, largura: number): number | null {
  const p = curva.pontos;
  if (p.length === 0 || largura > p.at(-1)![0]) return null;
  if (largura <= p[0]![0]) return p[0]![1];
  for (let i = 1; i < p.length; i++) {
    const [l1, h1] = p[i - 1]!;
    const [l2, h2] = p[i]!;
    if (largura <= l2) return h1 + ((h2 - h1) * (largura - l1)) / (l2 - l1);
  }
  return null;
}

/** "janela de correr 4 folhas" → 4. Sem número: null. */
export function folhasDoModelo(modelo: string | null): number | null {
  const achado = modelo ? /(\d+)\s*folhas?/i.exec(modelo) : null;
  return achado ? Number(achado[1]) : null;
}

/** Nº de folhas mais comum de cada tipo (quando o modelo não diz). */
const FOLHAS_COMUNS: Record<Tipo, number> = {
  janela: 2,
  porta_correr: 2,
  porta_janela: 2,
  porta_giro: 1,
  maxim_ar: 1,
  basculante: 1,
  fachada: 1,
  outro: 1,
};

/**
 * Modelos que as regras de fábrica NÃO cobrem: em vez de forçar uma regra que não é
 * do modelo (ex.: janela de canto avaliada como janela central), devolve o motivo do
 * "avaliar". null = o modelo é coberto pelas regras do tipo.
 */
function modeloSemDiagrama(tipo: Tipo, modelo: string | null): string | null {
  const t = normalizar(modelo ?? "");
  if (tipo === "janela" || tipo === "porta_correr" || tipo === "porta_janela") {
    const especial = [
      ["canto", "janela de canto"],
      ["camarao", "camarão"],
      ["pivot", "pivotante"],
      ["guilhotina", "guilhotina"],
      ["venezian", "veneziana"],
      ["abrir", "de abrir"],
    ].find(([palavra]) => t.includes(palavra!));
    if (especial) return `Modelo ${especial[1]}: as regras cadastradas são de correr comum, sem diagrama para esse modelo. Conferir no catálogo do fornecedor.`;
  }
  if ((tipo === "maxim_ar" || tipo === "basculante") && /fix|bandeira|sobre|travessa/.test(t)) {
    return "Conjunto com fixo/bandeira: o limite do catálogo é da folha móvel (até 900 × 900 mm, pág. 27). Conferir a medida da folha.";
  }
  return null;
}

type Veredito = { passa: true; nota: string } | { passa: false; nota: string };

/** Avalia uma regra de limites fixos. */
function avaliarLimites(r: RegraSuprema, largura: number, altura: number): Veredito {
  const lista: string[] = [];
  if (r.larguraMax && largura > r.larguraMax) lista.push(`largura ${mm(largura)} passa ${largura - r.larguraMax} mm do limite de ${mm(r.larguraMax)}`);
  if (r.alturaMax && altura > r.alturaMax) lista.push(`altura ${mm(altura)} passa ${altura - r.alturaMax} mm do limite de ${mm(r.alturaMax)}`);
  return lista.length > 0 ? { passa: false, nota: lista.join("; ") } : { passa: true, nota: textoLimite(r) };
}

/** Avalia uma regra de curvas na pressão da obra. */
function avaliarCurvas(r: RegraSuprema, largura: number, altura: number, pressao: number): Veredito {
  const curvas = [...r.curvas!].sort((a, b) => a.pressao - b.pressao);
  const suportadas = curvas.filter((c) => {
    const h = alturaMaxNaCurva(c, largura);
    return h !== null && altura <= h;
  });
  const maxima = suportadas.at(-1)?.pressao;
  // Curva da obra: a da pressão pedida, ou a próxima acima (lado seguro).
  const daObra = curvas.find((c) => c.pressao >= pressao);
  if (!daObra) return { passa: false, nota: `o diagrama vai só até ${curvas.at(-1)?.pressao} kg/m²` };

  const hObra = alturaMaxNaCurva(daObra, largura);
  if (hObra === null) {
    return { passa: false, nota: `largura ${mm(largura)} passa do diagrama (até ${mm(daObra.pontos.at(-1)![0])})` };
  }
  if (altura > hObra) {
    return { passa: false, nota: `com ${mm(largura)} de largura, a altura máxima a ${daObra.pressao} kg/m² é ${mm(hObra)} (projeto: ${mm(altura)})` };
  }
  return { passa: true, nota: `aguenta até ${maxima} kg/m² de pressão de ensaio (obra: ${pressao} kg/m²)` };
}

function avaliarRegra(r: RegraSuprema, largura: number, altura: number, pressao: number): Veredito {
  const limites = avaliarLimites(r, largura, altura);
  if (!limites.passa || !r.curvas?.length) return limites;
  return avaliarCurvas(r, largura, altura, pressao);
}

/** Avalia se a esquadria cabe na linha Suprema, segundo as regras cadastradas. */
export function avaliarSuprema(e: Esquadria, regras: RegraSuprema[], pressao = PRESSAO_PADRAO): AvaliacaoSuprema {
  const medida = e.medida.valor;
  const tipo = e.tipo.valor;
  if (!medida) return { resultado: "avaliar", nota: "Sem medida para avaliar." };
  if (e.medida.status === "conferir") return { resultado: "avaliar", nota: "Medida a conferir antes de avaliar." };
  if (!tipo) return { resultado: "avaliar", nota: "Tipo não identificado." };

  const especial = modeloSemDiagrama(tipo, e.modelo.valor);
  if (especial) return { resultado: "avaliar", nota: especial };

  // Sem número de folhas no modelo, supõe o mais comum do tipo e avisa.
  const folhasLidas = folhasDoModelo(e.modelo.valor);
  const folhas = folhasLidas ?? FOLHAS_COMUNS[tipo];
  const doTipo = regras.filter((r) => r.tipo === tipo && (!r.folhas || r.folhas.includes(folhas)));
  if (doTipo.length === 0) {
    return { resultado: "avaliar", nota: `Sem regra cadastrada para ${ROTULO_TIPO[tipo].toLowerCase()}${folhasLidas ? ` de ${folhas} folhas` : ""}.` };
  }

  const confiaveis = doTipo.filter((r) => r.confiavel);
  if (confiaveis.length === 0) {
    const referencias = doTipo.map((r) => `${r.descricao}: ${textoLimite(r)} (${fonteDe(r)})`).join("; ");
    return { resultado: "avaliar", nota: `Referência não oficial — ${referencias}. Conferir no catálogo do fornecedor.` };
  }

  const avisos = [
    e.medida.status === "estimado" ? "medida estimada, conferir" : "",
    folhasLidas === null && confiaveis.some((r) => r.folhas) ? `nº de folhas não informado, considerei ${folhas}` : "",
  ].filter(Boolean);
  const aviso = avisos.length ? ` (${avisos.join("; ")})` : "";

  const v = primeiraQuePassa(confiaveis, medida.largura, medida.altura, pressao);
  const sugestao = sugerirFolhas(regras, tipo, folhas, medida.largura, medida.altura, pressao, v.passou ? v.leve : false);
  const extra = sugestao ? { sugestao } : {};
  if (v.passou) {
    const obs = v.regra.obs ? ` ${v.regra.obs}.` : "";
    return { resultado: "atende", regraId: v.regra.id, nota: `Atende: ${nomeDe(v.regra)}, ${v.nota}. Fonte: ${fonteDe(v.regra)}${aviso}.${obs}`, ...extra };
  }
  const nem = confiaveis.length > 1 ? `nem com ${nomeDe(v.regra)}` : nomeDe(v.regra);
  return { resultado: "nao_atende", regraId: v.regra.id, nota: `Não atende ${nem}: ${v.nota}. Fonte: ${fonteDe(v.regra)}${aviso}.`, ...extra };
}

type Passagem = { passou: true; regra: RegraSuprema; nota: string; leve: boolean } | { passou: false; regra: RegraSuprema; nota: string };

/** Primeira regra (da mais leve para a reforçada) que passa; `leve` = passou já na primeira. */
function primeiraQuePassa(confiaveis: RegraSuprema[], largura: number, altura: number, pressao: number): Passagem {
  let ultimo: Passagem | undefined;
  for (const [i, r] of confiaveis.entries()) {
    const v = avaliarRegra(r, largura, altura, pressao);
    if (v.passa) return { passou: true, regra: r, nota: v.nota, leve: i === 0 };
    ultimo = { passou: false, regra: r, nota: v.nota };
  }
  return ultimo!;
}

/**
 * Sugestão de orçamentista: a mesma medida com outro nº de folhas cabe na Suprema
 * (ou cabe sem reforço)? Ex.: janela 2 folhas larga demais → "faça com 04 folhas".
 * Só sugere quando melhora: do "não atende" para "atende", ou do reforço para o simples.
 */
function sugerirFolhas(regras: RegraSuprema[], tipo: Tipo, folhasAtuais: number, largura: number, altura: number, pressao: number, jaLeve: boolean): string | undefined {
  if (jaLeve) return undefined;
  const doTipo = regras.filter((r) => r.tipo === tipo && r.confiavel && r.folhas);
  const opcoes = [...new Set(doTipo.flatMap((r) => r.folhas!))].filter((f) => f !== folhasAtuais).sort((a, b) => a - b);
  for (const f of opcoes) {
    const v = primeiraQuePassa(doTipo.filter((r) => r.folhas!.includes(f)), largura, altura, pressao);
    if (!v.passou) continue;
    const como = v.leve ? "com perfis simples, sem reforço" : `com ${nomeDe(v.regra)}`;
    return `Sugestão: fazer com ${String(f).padStart(2, "0")} folhas — cabe na Suprema ${como} (${fonteDe(v.regra)}). Confirmar com o cliente.`;
  }
  return undefined;
}
