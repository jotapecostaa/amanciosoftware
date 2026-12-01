/**
 * Uso da cota grátis do Gemini, para a pessoa saber se está perto do limite.
 *
 * O Google não tem consulta de "quanto resta" (ai.google.dev/gemini-api/docs/rate-limits,
 * conferido em 01/12/2026): o limite é por projeto do Google, aparece no AI Studio e a
 * cota do dia (RPD) zera à meia-noite do Pacífico. Então:
 *  - cada consulta respondida é contada aqui, por modelo, no "dia do Google";
 *  - o limite do dia vem do próprio Google (o erro 429 traz o "quotaValue") ou a
 *    pessoa digita o número que vê no AI Studio.
 * A contagem é deste computador: outro computador com a mesma chave gasta a mesma cota.
 * Fica em Ajustes ("gemini.uso"), fora do backup.
 */
import { banco } from "../db/banco";

export const AJUSTE_USO = "gemini.uso";
export const LINK_LIMITES_AI_STUDIO = "https://aistudio.google.com/rate-limit?timeRange=last-28-days";

const FUSO_GOOGLE = "America/Los_Angeles";

export interface UsoGemini {
  /** Dia do Google (AAAA-MM-DD no Pacífico) a que as consultas se referem. */
  dia: string;
  consultas: Record<string, number>;
  /** Modelos cuja cota do dia acabou (o Google avisou). */
  esgotados: string[];
  /** Limite de consultas por dia de cada modelo (do Google ou digitado). Vale para os próximos dias. */
  limitePorDia: Record<string, number>;
}

export const USO_VAZIO: UsoGemini = { dia: "", consultas: {}, esgotados: [], limitePorDia: {} };

/** Hora de Los Angeles como partes numéricas. */
function partesNoPacifico(agora: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO_GOOGLE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(agora);
  const n = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)!.value);
  return { ano: n("year"), mes: n("month"), dia: n("day"), hora: n("hour"), minuto: n("minute"), segundo: n("second") };
}

/** Diferença (ms) entre a hora do Pacífico e o UTC naquele instante. */
function deslocamento(agora: Date): number {
  const p = partesNoPacifico(agora);
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - Math.floor(agora.getTime() / 1000) * 1000;
}

/** Dia do Google: a data no Pacífico, AAAA-MM-DD. */
export function diaDoGoogle(agora = new Date()): string {
  const p = partesNoPacifico(agora);
  return `${p.ano}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

/** Próxima meia-noite do Pacífico (quando a cota do dia volta). */
export function proximaVirada(agora = new Date()): Date {
  const p = partesNoPacifico(agora);
  const meiaNoite = Date.UTC(p.ano, p.mes - 1, p.dia + 1);
  const aproximada = new Date(meiaNoite - deslocamento(agora));
  return new Date(meiaNoite - deslocamento(aproximada)); // dia de troca do horário de verão
}

/** Limite do dia que o Google informa no erro 429 ("quotaId" …PerDay… com "quotaValue"). */
export function cotaDoErro(mensagem: string): { porDia?: number } {
  // Cada violação: "quotaId": "...", "quotaDimensions": {...}, "quotaValue": "250"
  for (const trecho of mensagem.split('"quotaId"').slice(1)) {
    const id = /^\s*:\s*"([^"]*)"/.exec(trecho)?.[1] ?? "";
    const valor = Number(/"quotaValue"\s*:\s*"(\d+)"/.exec(trecho)?.[1]);
    if (/PerDay/i.test(id) && valor > 0) return { porDia: valor };
  }
  return {};
}

/** O uso do dia de hoje (outro dia: consultas e esgotados zerados, limites mantidos). */
function doDia(uso: UsoGemini, agora: Date): UsoGemini {
  const dia = diaDoGoogle(agora);
  return uso.dia === dia ? uso : { ...uso, dia, consultas: {}, esgotados: [] };
}

export function somarConsulta(uso: UsoGemini, modelo: string, agora = new Date()): UsoGemini {
  const u = doDia(uso, agora);
  return { ...u, consultas: { ...u.consultas, [modelo]: (u.consultas[modelo] ?? 0) + 1 } };
}

export function definirLimite(uso: UsoGemini, modelo: string, limite: number | null): UsoGemini {
  const outros = Object.fromEntries(Object.entries(uso.limitePorDia).filter(([m]) => m !== modelo));
  return { ...uso, limitePorDia: limite && limite > 0 ? { ...outros, [modelo]: Math.round(limite) } : outros };
}

/** Erro 429: guarda o limite do dia que o Google disser; se foi a cota do dia, marca o modelo como esgotado. */
export function anotarErroDeCota(uso: UsoGemini, modelo: string, mensagem: string, agora = new Date()): UsoGemini {
  let u = doDia(uso, agora);
  const { porDia } = cotaDoErro(mensagem);
  if (porDia) u = definirLimite(u, modelo, porDia);
  if (/PerDay/i.test(mensagem) && !u.esgotados.includes(modelo)) u = { ...u, esgotados: [...u.esgotados, modelo] };
  return u;
}

export interface UsoDoModelo {
  modelo: string;
  consultas: number;
  limite: number | undefined;
  esgotado: boolean;
}

/** Hoje: o modelo escolhido primeiro (mesmo sem uso), depois os outros que foram usados. */
export function usoDeHoje(uso: UsoGemini, escolhido: string, agora = new Date()): UsoDoModelo[] {
  const u = doDia(uso, agora);
  const modelos = [escolhido, ...Object.keys(u.consultas).filter((m) => m !== escolhido)];
  return modelos.map((modelo) => ({
    modelo,
    consultas: u.consultas[modelo] ?? 0,
    limite: u.limitePorDia[modelo],
    esgotado: u.esgotados.includes(modelo),
  }));
}

/** Lê, muda e grava numa transação só (até 3 consultas terminam ao mesmo tempo). */
async function mudarUso(mudar: (uso: UsoGemini) => UsoGemini): Promise<void> {
  await banco.transaction("rw", banco.ajustes, async () => {
    const atual = ((await banco.ajustes.get(AJUSTE_USO))?.valor as UsoGemini | undefined) ?? USO_VAZIO;
    await banco.ajustes.put({ chave: AJUSTE_USO, valor: mudar(atual) });
  });
}

export const lerUso = async (): Promise<UsoGemini> => ((await banco.ajustes.get(AJUSTE_USO))?.valor as UsoGemini | undefined) ?? USO_VAZIO;
export const gravarLimite = (modelo: string, limite: number | null) => mudarUso((u) => definirLimite(u, modelo, limite));

/** O que o pedidor do Gemini avisa: consulta respondida e erro de cota. */
export interface RegistroUso {
  consulta(modelo: string): void;
  erroDeCota(modelo: string, mensagem: string): void;
}

/** Registro no banco deste computador. Falha ao gravar não atrapalha a análise. */
export const registroUsoGemini: RegistroUso = {
  consulta: (modelo) => void mudarUso((u) => somarConsulta(u, modelo)).catch(() => {}),
  erroDeCota: (modelo, mensagem) => void mudarUso((u) => anotarErroDeCota(u, modelo, mensagem)).catch(() => {}),
};
