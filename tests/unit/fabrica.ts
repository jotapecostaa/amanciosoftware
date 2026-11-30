/**
 * Fábrica de esquadrias para testes: item válido e completo, com sobrescritas.
 */
import type { Campo, Esquadria, Medida, Tipo } from "../../src/lib/dominio/tipos";

const origem = { arquivoId: "a1", pagina: 2 };

export function campoOk<T>(valor: T | null, pagina = 2): Campo<T> {
  return { valor, status: "confirmado", origem: { ...origem, pagina } };
}

export function esquadria(sobrescrever: Partial<Esquadria> = {}): Esquadria {
  return {
    id: crypto.randomUUID(),
    projetoId: "p1",
    codigo: campoOk("J01"),
    ambiente: campoOk("Quarto 1"),
    tipo: campoOk<Tipo>("janela"),
    modelo: campoOk("janela de correr 2 folhas"),
    material: campoOk<"aluminio" | "outro">("aluminio"),
    quantidade: campoOk(1),
    medida: campoOk<Medida>({ largura: 1200, altura: 1000, referencia: "vao" }),
    vidro: campoOk("incolor 4 mm"),
    acabamento: campoOk("branco"),
    persiana: campoOk<"sim" | "nao">("nao"),
    suprema: { resultado: "avaliar", nota: "Ainda não avaliada" },
    imagem: { tipo: "ilustrativa" },
    observacoesWVetro: "",
    incluido: true,
    editadoPorPessoa: false,
    ...sobrescrever,
  };
}

export function comMedida(largura: number, altura: number, status: Campo<Medida>["status"] = "confirmado"): Campo<Medida> {
  const valor: Medida = { largura, altura, referencia: "vao" };
  return status === "estimado"
    ? { valor, status, base: "proporção da fachada", confianca: "media" }
    : { valor, status, origem };
}
