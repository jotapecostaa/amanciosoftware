/**
 * Prepara os itens antes de gerar a relação: todo item sai com medida (típica, estimada,
 * quando o projeto não deu nenhuma) e com a Suprema avaliada pelas regras atuais
 * (inclui a sugestão de nº de folhas). O que mudou fica salvo no projeto, para a
 * revisão e o PDF mostrarem a mesma coisa.
 */
import { MEDIDAS_TIPICAS } from "../../data/medidasTipicas";
import * as repo from "../db/repositorio";
import type { Esquadria } from "../dominio/tipos";
import { lerConfigSuprema } from "../regras/configSuprema";
import { garantirMedida, type MedidaTipica } from "../regras/estimativa";
import { avaliarSuprema } from "../regras/suprema";

export async function prepararItensDaRelacao(projetoId: string): Promise<Esquadria[]> {
  const tabela = await repo.lerAjuste<MedidaTipica[]>("regras.medidas", MEDIDAS_TIPICAS);
  const { regras, pressao } = await lerConfigSuprema();
  const itens = (await repo.listarItens(projetoId)).filter((e) => e.incluido);
  const prontos = itens.map((e) => {
    const completo = garantirMedida(e, tabela);
    return { ...completo, suprema: avaliarSuprema(completo, regras, pressao) };
  });
  const mudaram = prontos.filter((e, i) => JSON.stringify(e.medida) !== JSON.stringify(itens[i]!.medida) || JSON.stringify(e.suprema) !== JSON.stringify(itens[i]!.suprema));
  if (mudaram.length) await repo.salvarItens(projetoId, mudaram);
  return prontos;
}
