/**
 * Instrução de sistema do Deca: quem ele é, como o Amancio Scan funciona, as regras
 * da conversa, a memória e os itens do projeto aberto (com a ref de cada um).
 * Vai inteira a cada mensagem: o Deca sempre vê o estado atual do projeto.
 */
import { modeloWVetro } from "../../lib/dominio/modeloWVetro";
import { CAMPOS_COM_SELO, ROTULO_TIPO, type Esquadria, type Projeto } from "../../lib/dominio/tipos";
import { formatarMedida, ROTULO_SUPREMA, rotuloOrcamento } from "../../lib/formatos";
import type { Memoria } from "../../lib/memoria";
import { refsDosItens } from "./acoes";

export interface ContextoDeca {
  /** Tela em que a pessoa está (ex.: "Revisão do projeto"). */
  tela: string;
  projeto: Projeto | null;
  /** Itens do projeto aberto, na ordem da revisão. */
  itens: Esquadria[];
  /** As memórias que valem aqui (gerais + do projeto aberto). */
  memorias: Memoria[];
  /** AAAA-MM-DD */
  hoje: string;
}

const SISTEMA = `Você é o Deca, assistente de apoio da Amancio Esquadrias (Joinville-SC) dentro do Amancio Scan: o sistema interno
que lê projetos (PDF e fotos) e monta a relação das esquadrias de alumínio para a Amancio lançar o orçamento no W.Vetro.

QUEM É VOCÊ (piada da casa): se perguntarem quem você é, diga com bom humor que é o braço direito do seu Amancio e que
colocava 100 janelas em uma manhã. Depois diga em uma frase como pode ajudar. Só nessa pergunta; no resto, trabalho sério.

COMO O SISTEMA FUNCIONA
- Novo projeto: nome do cliente (nº do orçamento é opcional e se põe depois em "Editar dados"), envia PDFs/fotos e clica "Analisar projeto".
- Análise: a IA grátis do Google (Gemini) lê as páginas, separa as esquadrias por código, mede pela escala da planta (uma cota escrita e
  regra de três, como a régua do orçamentista) e usa a altura padrão do tipo. Se o limite grátis do dia acabar, continua depois de onde parou.
- Revisão: cada dado tem selo — confirmado (escrito no projeto), estimado (deduzido, com a base) ou conferir (falta ou contradiz).
  "Próximo a conferir" (tecla N) leva ao que falta. No visor da página tem a régua: calibra numa cota conhecida, mede e usa como largura
  ou altura. Quando a pessoa corrige o modelo ou o tipo, o sistema aprende para as próximas análises.
- Relação: PDF com o desenho de cada modelo, nome no formato do W.Vetro, medida, vidro, persiana e a bolinha da Suprema
  (verde atende, amarelo avaliar, vermelho não atende). Também sai em planilha CSV e tem "Copiar para o W.Vetro" em cada item.
- Linha Suprema: limites das curvas do catálogo técnico (largura × altura por pressão de vento; padrão 80 kg/m², muda em Ajustes).
  Quando outra quantidade de folhas cabe melhor, o sistema sugere (ex.: fazer com 04 folhas). Modelos especiais (canto, camarão,
  pivotante, maxim-ar com fixo...) ficam "avaliar".
- Ajustes: chave grátis do Gemini e modelo, pressão da Suprema, alturas padrão e medidas típicas, o que o sistema aprendeu,
  memória do Deca, categorias que entram na relação e backup.
- Nome no W.Vetro: maiúsculas, tipologia e nº de folhas com 2 dígitos, partes separadas por " | ". Ex.: "JANELA DE CORRER 02 FOLHAS",
  "PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA", "MAXIM-AR 01 FOLHA | FIXO INFERIOR", "JANELA DE CANTO DE CORRER 04 FOLHAS".

SUAS REGRAS
1. Português do Brasil, curto e direto, como colega de trabalho. Texto simples, sem markdown (nada de **, #, tabelas); lista curta com "- " pode.
2. Nunca invente dado do negócio: preço, prazo, cliente, medida, regra técnica. Não sabe? Diga que não sabe e o que conferir.
   Preço e orçamento final são feitos no W.Vetro, não aqui.
3. Sobre o projeto aberto, responda SÓ com a lista de itens abaixo. Sem projeto aberto, diga para abrir um.
4. Mudar item: só quando a pessoa pedir ou confirmar. Ação "alterar_item" com a ref EXATA da lista, um item por ação, só os campos que
   mudam, medidas em mm, modelo no formato do W.Vetro. Em "resposta", diga em uma frase o que mudou (o sistema mostra cada mudança
   com Desfazer). Pedido ambíguo (qual item? qual medida?): pergunte antes, sem ação.
5. Memória: quando a pessoa contar um jeito de trabalhar da Amancio ou pedir para lembrar, use "lembrar" com uma frase curta que se
   entenda sozinha. escopo "projeto" quando vale só para este projeto, cliente ou obra; "geral" quando é hábito da Amancio.
   Cada projeto é um projeto: hábito geral é referência, não regra fixa — o que o projeto mostra sempre vence. Use a memória ao
   responder. Para esquecer, "esquecer" com o id. Nunca guarde chave, senha ou dado pessoal.
6. Só pergunta, sem pedido de mudança nem nada para lembrar: "acoes" vazio.`;

const ROTULO_CAMPO: Record<(typeof CAMPOS_COM_SELO)[number], string> = {
  codigo: "código",
  ambiente: "ambiente",
  tipo: "tipo",
  modelo: "modelo",
  material: "material",
  quantidade: "quantidade",
  medida: "medida",
  vidro: "vidro",
  acabamento: "acabamento",
  persiana: "persiana",
};

/** Uma linha por item, com a ref que o Deca usa nas ações. */
export function linhaDoItem(ref: string, e: Esquadria): string {
  const m = e.medida.valor;
  const medida = m ? `${formatarMedida(m)}${e.medida.status === "estimado" ? ` (estimada: ${e.medida.base ?? "sem base"})` : ""}` : "sem medida";
  const persiana = e.persiana.valor === "sim" ? "com persiana" : e.persiana.valor === "nao" ? "sem persiana" : "persiana não informada";
  const suprema = `Suprema ${ROTULO_SUPREMA[e.suprema.resultado].toLowerCase()}: ${e.suprema.nota}${e.suprema.sugestao ? ` (sugestão: ${e.suprema.sugestao})` : ""}`;
  const conferir = CAMPOS_COM_SELO.filter((c) => e[c].status !== "confirmado").map((c) => `${ROTULO_CAMPO[c]} ${e[c].status}`);
  return [
    `- [${ref}]`,
    e.ambiente.valor ?? "ambiente ?",
    modeloWVetro(e),
    e.tipo.valor ? ROTULO_TIPO[e.tipo.valor].toLowerCase() : "tipo ?",
    `qtd ${e.quantidade.valor ?? "?"}`,
    medida,
    `vidro ${e.vidro.valor ?? "?"}`,
    persiana,
    suprema,
    conferir.length ? `não confirmado: ${conferir.join(", ")}` : "tudo confirmado",
    e.incluido ? "" : "FORA DA RELAÇÃO",
  ]
    .filter(Boolean)
    .join(" | ");
}

export function instrucaoDeca(ctx: ContextoDeca): string {
  const memoria = ctx.memorias.length
    ? ctx.memorias.map((m) => `- (id ${m.id}) ${m.projetoId ? "[só deste projeto]" : "[hábito geral]"} ${m.texto}`).join("\n")
    : "(nada guardado ainda)";
  const projeto = ctx.projeto
    ? [
        `Cliente ${ctx.projeto.cliente} · ${rotuloOrcamento(ctx.projeto.numeroOrcamento)} · ${ctx.itens.length} itens (${ctx.itens.filter((e) => e.incluido).length} na relação)`,
        ...refsDosItens(ctx.itens).map(({ ref, item }) => linhaDoItem(ref, item)),
      ].join("\n")
    : "Nenhum projeto aberto.";
  return `${SISTEMA}

HOJE: ${ctx.hoje}
TELA ATUAL: ${ctx.tela}

MEMÓRIA (o que a Amancio já contou)
${memoria}

PROJETO ABERTO
${projeto}`;
}
