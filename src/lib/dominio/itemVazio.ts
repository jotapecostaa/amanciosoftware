/**
 * Esquadria vazia: todos os campos em "conferir" com o mesmo motivo.
 * Usada no aviso de páginas não lidas e no item adicionado à mão na revisão.
 */
import { CAMPOS_COM_SELO, type Esquadria, type Origem } from "./tipos";

export function itemVazio(projetoId: string, motivo: string, origem?: Origem): Esquadria {
  const vazio = { valor: null, status: "conferir" as const, base: motivo };
  const campos = Object.fromEntries(CAMPOS_COM_SELO.map((c) => [c, vazio])) as Pick<Esquadria, (typeof CAMPOS_COM_SELO)[number]>;
  return {
    id: crypto.randomUUID(),
    projetoId,
    ...campos,
    codigo: origem ? { ...vazio, origem } : vazio,
    suprema: { resultado: "avaliar", nota: "Sem dados." },
    imagem: { tipo: "ilustrativa" },
    observacoesWVetro: "",
    incluido: true,
    editadoPorPessoa: false,
  };
}
