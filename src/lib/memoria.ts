/**
 * Memória do Deca: o que a Amancio conta ao assistente ("janela de banheiro aqui é
 * maxim-ar", "esse cliente quer tudo em vidro laminado").
 *
 * Duas escalas, porque cada projeto é um projeto:
 *  - geral (projetoId null): hábito da Amancio, vale como REFERÊNCIA em todo projeto;
 *  - de um projeto: nota que vale só nele.
 * Entra nas conversas com o Deca e nas instruções da leitura dos PDFs, sempre com
 * a regra de que o que o projeto mostra vence o hábito.
 *
 * Fica em Ajustes (chave "deca.memorias"), vai no backup e pode ser apagada.
 */
import { normalizar } from "./regras/texto";

export const AJUSTE_MEMORIAS = "deca.memorias";
/** Limite por escala: até 100 hábitos gerais e até 100 notas em cada projeto. */
const LIMITE = 100;

/** Conversa com o Deca: uma por projeto (cada projeto é um projeto) e uma geral, sem projeto aberto. */
export const AJUSTE_CONVERSA = "deca.conversa";
export const chaveConversa = (projetoId: string | null) => (projetoId ? `${AJUSTE_CONVERSA}.${projetoId}` : AJUSTE_CONVERSA);

export interface Memoria {
  id: string;
  texto: string;
  /** null = hábito geral; senão, nota só deste projeto. */
  projetoId: string | null;
  /** AAAA-MM-DD */
  data: string;
}

/** Data de hoje no fuso do computador, AAAA-MM-DD (toISOString daria o dia em UTC). */
export const hojeLocal = () => new Date().toLocaleDateString("sv-SE");

/** "2026-12-01" → "01/12/2026", sem passar por Date (evita o dia anterior no fuso -3). */
export const dataCurta = (aaaaMmDd: string) => aaaaMmDd.split("-").reverse().join("/");

export function novaMemoria(texto: string, projetoId: string | null): Memoria {
  return { id: crypto.randomUUID().slice(0, 8), texto: texto.trim(), projetoId, data: hojeLocal() };
}

/**
 * Põe a memória na frente, sem repetir o mesmo texto na mesma escala. O limite vale
 * por escala: notas de um projeto nunca empurram para fora os hábitos gerais.
 */
export function acrescentarMemoria(lista: Memoria[], m: Memoria): Memoria[] {
  const igual = (x: Memoria) => x.projetoId === m.projetoId && normalizar(x.texto) === normalizar(m.texto);
  let naEscala = 0;
  return [m, ...lista.filter((x) => !igual(x))].filter((x) => x.projetoId !== m.projetoId || ++naEscala <= LIMITE);
}

/** Projeto excluído: as notas dele saem (as gerais e as de outros projetos ficam). */
export const semOProjeto = (lista: Memoria[], projetoId: string) => lista.filter((m) => m.projetoId !== projetoId);

/** As que valem num projeto: as gerais e as dele (sem projeto aberto, só as gerais). */
export const memoriasQueValem = (lista: Memoria[], projetoId: string | null) =>
  lista.filter((m) => m.projetoId === null || m.projetoId === projetoId);

/** Trecho das instruções da leitura dos PDFs (vazio se não houver nada). Recebe as que valem no projeto. */
export function textoDasMemorias(lista: Memoria[]): string {
  const gerais = lista.filter((m) => m.projetoId === null);
  const doProjeto = lista.filter((m) => m.projetoId !== null);
  if (lista.length === 0) return "";
  const linhas = (ms: Memoria[]) => ms.map((m) => `   - ${m.texto}`).join("\n");
  return [
    "\n13. O QUE A AMANCIO CONTOU (memória do assistente Deca). Cada projeto é um projeto: o que estiver desenhado ou",
    "    escrito NESTE projeto sempre vence. Use isto só para decidir o que o projeto não deixa claro.",
    gerais.length ? `   Hábitos da Amancio:\n${linhas(gerais)}` : "",
    doProjeto.length ? `   Notas sobre ESTE projeto:\n${linhas(doProjeto)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
