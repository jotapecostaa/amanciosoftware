/**
 * Modo demonstração (`?simulado=1`): IA simulada com as esquadrias do projeto
 * fictício de testes (tests/fixtures/projeto-ficticio.pdf). Serve para ver o
 * fluxo inteiro sem chave do Gemini e para os testes ponta a ponta.
 * NÃO são dados reais de cliente.
 */
import type { EsquadriaIa } from "../dominio/esquemas";
import type { Caixa, Tipo } from "../dominio/tipos";
import type { Analisador } from "./analisador";
import { criarAnalisadorSimulado } from "./simulado";

function item(
  arquivoId: string,
  codigo: string,
  tipo: Tipo,
  modelo: string,
  ambiente: string,
  [largura, altura]: [number, number],
  quantidade: number,
  vidro: string,
  material: "aluminio" | "outro",
): EsquadriaIa {
  const quadro = { arquivoId, pagina: 2, trecho: `${codigo} — ${modelo} — ${ambiente}` };
  return {
    codigo: { valor: codigo, status: "confirmado", origem: { arquivoId, pagina: 1, trecho: codigo } },
    ambiente: { valor: ambiente, status: "confirmado", origem: quadro },
    tipo: { valor: tipo, status: "confirmado", origem: quadro },
    modelo: { valor: modelo, status: "confirmado", origem: quadro },
    material: { valor: material, status: "confirmado", origem: { ...quadro, trecho: material === "aluminio" ? "Alumínio branco" : "Madeira" } },
    quantidade: { valor: quantidade, status: "confirmado", origem: { ...quadro, trecho: `${codigo} — ${quantidade} un.` } },
    medida: {
      valor: { largura, altura, referencia: "nao_informado" },
      status: "confirmado",
      origem: { ...quadro, trecho: `${(largura / 1000).toFixed(2).replace(".", ",")} x ${(altura / 1000).toFixed(2).replace(".", ",")}` },
    },
    vidro: vidro === "—" ? { valor: null, status: "conferir", base: "Não informado no projeto" } : { valor: vidro, status: "confirmado", origem: quadro },
    acabamento: { valor: "branco", status: "confirmado", origem: quadro },
    persiana:
      codigo === "J01"
        ? { valor: "sim", status: "confirmado", origem: { arquivoId, pagina: 2, trecho: "persiana integrada somente em J01" } }
        : { valor: "nao", status: "estimado", base: "A observação do quadro cita persiana só na J01", confianca: "alta" },
    imagem: { tipo: "projeto", origem: { arquivoId, pagina: 1 } },
    observacoesWVetro: `${modelo}. Conferir sentido de abertura na obra.`,
  };
}

/** Itens do projeto fictício, ligados ao id real do primeiro arquivo enviado. */
export function itensDemonstracao(arquivoId: string): EsquadriaIa[] {
  return [
    item(arquivoId, "J01", "janela", "Janela de correr 2 folhas", "Quarto 1", [1200, 1000], 2, "Incolor 4 mm", "aluminio"),
    item(arquivoId, "J02", "maxim_ar", "Maxim-ar 1 folha", "Banheiro", [600, 600], 1, "Mini boreal 4 mm", "aluminio"),
    item(arquivoId, "P01", "porta_correr", "Porta de correr 2 folhas", "Sala", [2000, 2100], 1, "Temperado 8 mm", "aluminio"),
    item(arquivoId, "P02", "porta_giro", "Porta de giro", "Lavabo", [700, 2100], 1, "—", "outro"),
  ];
}

export function criarAnalisadorDemonstracao(): Analisador {
  let simulado: Analisador | undefined;
  // Onde cada código está desenhado na planta fictícia (P02 não aparece: imagem ilustrativa).
  const caixas: Record<string, Caixa> = { J01: [115, 545, 195, 695], J02: [585, 790, 705, 885], P01: [755, 125, 815, 345] };
  const obter = (arquivoId: string) => (simulado ??= criarAnalisadorSimulado(itensDemonstracao(arquivoId), { caixas }));
  const atraso = () => new Promise((r) => setTimeout(r, 350)); // dá para ver as etapas na tela
  return {
    async mapear(entrada) {
      await atraso();
      return obter(entrada.arquivos[0]!.id).mapear(entrada);
    },
    async extrair(entrada, bloco) {
      await atraso();
      return obter(entrada.arquivos[0]!.id).extrair(entrada, bloco);
    },
    async localizar(lote) {
      return obter(lote[0]!.pagina.arquivoId).localizar(lote);
    },
  };
}
