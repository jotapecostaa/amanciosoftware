/**
 * Regras de coerência dos selos.
 *
 * Um dado só fica com o selo que consegue provar:
 *  - "confirmado" precisa de origem no projeto (ou ter sido digitado pela pessoa);
 *  - "estimado" precisa dizer a base do cálculo;
 *  - estimativa de confiança baixa precisa de faixa (mínimo e máximo).
 * O que não se prova vira "conferir", com o motivo em `base`.
 */
import type { EsquadriaIa } from "./esquemas";
import { CAMPOS_COM_SELO, type Campo, type Caixa, type Esquadria, type Origem } from "./tipos";

/** O item tem algum dado estimado ou para conferir? */
export const precisaConferir = (e: Esquadria) => CAMPOS_COM_SELO.some((c) => e[c].status !== "confirmado");

/** Devolve o campo com selo coerente; rebaixa para "conferir" quando não se prova. */
export function validarCampo<T>(c: Campo<T>): Campo<T> {
  const rebaixar = (motivo: string): Campo<T> => ({ ...c, status: "conferir", base: motivo });

  if (c.status === "confirmado" && !c.origem && !c.manual) {
    return rebaixar("Marcado como confirmado, mas sem origem no projeto");
  }
  if (c.status === "estimado" && !c.base?.trim()) {
    return rebaixar("Estimativa sem base informada");
  }
  if (c.status === "estimado" && c.confianca === "baixa" && !c.faixa) {
    return rebaixar("Estimativa de confiança baixa sem faixa");
  }
  return c;
}

type CampoIa = EsquadriaIa[(typeof CAMPOS_COM_SELO)[number]];
type OrigemIa = NonNullable<CampoIa["origem"]>;

/** Converte a origem da IA (caixa como lista) no tipo do domínio (caixa como tupla). */
function converterOrigem(o: OrigemIa | undefined): Origem | undefined {
  if (!o) return undefined;
  const { caixa, ...resto } = o;
  return caixa ? { ...resto, caixa: caixa as Caixa } : resto;
}

/** Converte um campo da IA (faixa como lista) no Campo do domínio e valida o selo. */
function converterCampo<T>(c: Omit<CampoIa, "valor" | "faixa"> & { valor: T | null; faixa?: T[] }): Campo<T> {
  const { faixa, origem, ...resto } = c;
  const campo: Campo<T> = { ...resto, origem: converterOrigem(origem) };
  if (faixa) campo.faixa = [faixa[0] as T, faixa[1] as T];
  if (!campo.origem) delete campo.origem;
  return validarCampo(campo);
}

/**
 * Quantidade "confirmada" precisa ter o número escrito no trecho lido (tirando o próprio
 * código: "P1" não prova 1 unidade). Teste real: a IA marcava como confirmada a contagem
 * de rótulos na planta, e a revisão não pedia para conferir.
 */
function quantidadeProvada(q: Campo<number>, codigo: string | null): Campo<number> {
  if (q.status !== "confirmado" || q.manual || q.valor === null || !q.origem?.trecho) return q;
  const trecho = q.origem.trecho.toLowerCase();
  const semCodigo = codigo?.trim() ? trecho.split(codigo.trim().toLowerCase()).join(" ") : trecho;
  if (new RegExp(`(^|\\D)0*${q.valor}(\\D|$)`).test(semCodigo)) return q;
  return { ...q, status: "estimado", base: "contagem na planta (o projeto não escreve a quantidade)", confianca: "media" };
}

/**
 * Transforma a esquadria devolvida pela IA no item do sistema:
 * gera id, liga ao projeto, valida todos os selos e deixa a Suprema para as regras.
 */
export function normalizarEsquadria(e: EsquadriaIa, projetoId: string): Esquadria {
  return {
    id: crypto.randomUUID(),
    projetoId,
    codigo: converterCampo(e.codigo),
    ambiente: converterCampo(e.ambiente),
    tipo: converterCampo(e.tipo),
    modelo: converterCampo(e.modelo),
    material: converterCampo(e.material),
    quantidade: quantidadeProvada(converterCampo(e.quantidade), e.codigo.valor),
    medida: converterCampo(e.medida),
    vidro: converterCampo(e.vidro),
    acabamento: converterCampo(e.acabamento),
    persiana: converterCampo(e.persiana),
    suprema: { resultado: "avaliar", nota: "Ainda não avaliada" },
    imagem: { tipo: e.imagem.tipo, origem: converterOrigem(e.imagem.origem) },
    observacoesWVetro: e.observacoesWVetro,
    ...(e.medicaoPlanta && {
      medicaoPlanta: {
        ...e.medicaoPlanta,
        cota: { ...e.medicaoPlanta.cota, caixa: e.medicaoPlanta.cota.caixa as Caixa },
        vao: e.medicaoPlanta.vao as Caixa,
      },
    }),
    incluido: true,
    editadoPorPessoa: false,
  };
}
