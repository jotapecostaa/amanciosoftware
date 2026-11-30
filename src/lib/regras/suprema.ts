/**
 * Avaliação da linha Suprema.
 *
 * Quem decide é a regra cadastrada (com fonte e data), nunca a IA.
 *  - Sem medida, sem tipo ou sem regra: "avaliar".
 *  - Só regras de fonte não confiável (antiga ou não oficial): "avaliar",
 *    citando a referência para ajudar a pessoa.
 *  - Regra confiável: "atende" ou "não atende", com o excesso em mm.
 *  - Medida estimada: o resultado vem com "medida estimada, conferir".
 */
import { ROTULO_TIPO, type AvaliacaoSuprema, type Esquadria, type Tipo } from "../dominio/tipos";

export interface RegraSuprema {
  id: string;
  tipo: Tipo;
  descricao: string;
  /** Limites em mm. Ausente = sem limite nessa dimensão. */
  larguraMax?: number;
  alturaMax?: number;
  fonte: string;
  /** Data da fonte ou da consulta (AAAA-MM-DD). */
  data: string;
  /** false = fonte antiga ou não oficial: só serve de referência. */
  confiavel: boolean;
}

const mm = (n: number) => `${n.toLocaleString("pt-BR")} mm`;

/** Texto dos limites de uma regra, ex.: "altura até 1750 mm". */
function textoLimite(r: RegraSuprema): string {
  const partes: string[] = [];
  if (r.larguraMax) partes.push(`largura até ${r.larguraMax} mm`);
  if (r.alturaMax) partes.push(`altura até ${r.alturaMax} mm`);
  return partes.join(" e ");
}

/** Lista o que passa do limite: ["altura 1.800 mm passa 50 mm do limite de 1.750 mm"]. */
function excessos(r: RegraSuprema, largura: number, altura: number): string[] {
  const lista: string[] = [];
  if (r.larguraMax && largura > r.larguraMax)
    lista.push(`largura ${mm(largura)} passa ${largura - r.larguraMax} mm do limite de ${mm(r.larguraMax)}`);
  if (r.alturaMax && altura > r.alturaMax)
    lista.push(`altura ${mm(altura)} passa ${altura - r.alturaMax} mm do limite de ${mm(r.alturaMax)}`);
  return lista;
}

/** Avalia se a esquadria cabe na linha Suprema, segundo as regras cadastradas. */
export function avaliarSuprema(e: Esquadria, regras: RegraSuprema[]): AvaliacaoSuprema {
  const medida = e.medida.valor;
  const tipo = e.tipo.valor;
  if (!medida) return { resultado: "avaliar", nota: "Sem medida para avaliar." };
  if (e.medida.status === "conferir") return { resultado: "avaliar", nota: "Medida a conferir antes de avaliar." };
  if (!tipo) return { resultado: "avaliar", nota: "Tipo não identificado." };

  const doTipo = regras.filter((r) => r.tipo === tipo);
  if (doTipo.length === 0) {
    return { resultado: "avaliar", nota: `Sem regra cadastrada para ${ROTULO_TIPO[tipo].toLowerCase()}.` };
  }

  const confiaveis = doTipo.filter((r) => r.confiavel);
  if (confiaveis.length === 0) {
    const referencias = doTipo.map((r) => `${r.descricao}: ${textoLimite(r)} (${r.fonte})`).join("; ");
    return {
      resultado: "avaliar",
      nota: `Referência não confirmada — ${referencias}. Conferir no catálogo do fornecedor.`,
    };
  }

  const aviso = e.medida.status === "estimado" ? " (medida estimada, conferir)" : "";
  for (const r of confiaveis) {
    const passou = excessos(r, medida.largura, medida.altura);
    if (passou.length > 0) {
      return {
        resultado: "nao_atende",
        regraId: r.id,
        nota: `Não atende: ${passou.join("; ")}. Fonte: ${r.fonte}${aviso}.`,
      };
    }
  }
  const regra = confiaveis[0]!;
  return {
    resultado: "atende",
    regraId: regra.id,
    nota: `Atende: ${regra.descricao}, ${textoLimite(regra)}. Fonte: ${regra.fonte}${aviso}.`,
  };
}
