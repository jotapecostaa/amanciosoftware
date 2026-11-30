# Planejamento — Esquadro

> **Status: rascunho.** Este documento ainda depende das [pendências](#pendências).
> Nada aqui está aprovado para desenvolvimento.

## Sumário

- [Objetivo](#objetivo)
- [Escopo](#escopo)
- [Fluxo de uso](#fluxo-de-uso)
- [Etapas da análise](#etapas-da-análise)
- [Regras de estimativa](#regras-de-estimativa)
- [Linha Suprema](#linha-suprema)
- [Relação em PDF](#relação-em-pdf)
- [W.Vetro](#wvetro)
- [Modelo de dados](#modelo-de-dados)
- [Estrutura de pastas prevista](#estrutura-de-pastas-prevista)
- [Decisões](#decisões)
- [Pendências](#pendências)

---

## Objetivo

Acelerar a preparação dos orçamentos da Amancio Esquadrias, principalmente em
projetos grandes. O sistema lê o projeto, organiza as esquadrias de alumínio e
entrega uma relação pronta para lançar no W.Vetro.

**Sucesso:** o orçamentista abre a relação e lança no W.Vetro sem precisar voltar
ao projeto, a não ser nos itens marcados como **estimado** ou **conferir**.

## Escopo

**Faz**

- Lê PDF e foto (planta, quadro de esquadrias, detalhes, memorial).
- Separa só as esquadrias de alumínio.
- Extrai, estima e sinaliza cada dado com a página de origem.
- Avalia a linha Suprema quando há dados e regras suficientes.
- Permite revisar, filtrar, editar, adicionar e remover itens.
- Gera o PDF da relação e imprime direto.

**Não faz**

- Não calcula preço. O preço continua no W.Vetro.
- Não lança nada no W.Vetro sozinho (não há integração oficial confirmada).
- Não fabrica nem libera medida estimada para produção.

**Seria um fracasso se**

- Uma medida estimada aparecesse como confirmada.
- Uma esquadria de outro material entrasse como alumínio sem aviso.
- Uma esquadria do projeto ficasse de fora sem aviso.

## Fluxo de uso

```mermaid
sequenceDiagram
    actor O as Orçamentista
    participant S as Esquadro
    participant IA as API Claude
    O->>S: Cliente, nº do orçamento e arquivos
    S->>S: Renderiza as páginas (miniaturas e recortes)
    S->>IA: Páginas + instruções + formato esperado
    IA-->>S: Itens com origem, selos e confiança
    S->>S: Valida o formato e aplica as regras da Suprema
    S-->>O: Tela de revisão
    O->>S: Corrige, filtra, adiciona, remove
    O->>S: Gerar relação
    S-->>O: PDF (baixar ou imprimir)
```

## Etapas da análise

| # | Etapa | O que sai |
|---|---|---|
| 1 | **Mapa do projeto** | Tipo de cada página: planta, quadro de esquadrias, fachada, detalhe, memorial |
| 2 | **Inventário** | Lista de esquadrias com código, ambiente e página onde aparece |
| 3 | **Material** | Alumínio confirmado, outro material, ou **conferir** |
| 4 | **Extração** | Tipo, medidas, quantidade, vidro, acabamento, persiana, observações |
| 5 | **Cruzamento** | Quadro × planta: quantidades e medidas que não batem viram **conferir** |
| 6 | **Estimativa** | Medidas faltantes com base, faixa e confiança |
| 7 | **Suprema** | Atende, não atende ou avaliar, com a fonte da regra |
| 8 | **Imagem** | Recorte do desenho na página; sem desenho, imagem ilustrativa marcada |

Cada dado guarda **página e trecho de origem** para a revisão.

## Regras de estimativa

A estimativa segue a ordem abaixo e para no primeiro nível que tiver dado.

1. **Cota no desenho:** medida escrita perto da esquadria em outra página.
2. **Escala da planta:** medida tirada pela escala e cotas gerais do ambiente.
3. **Proporção:** comparação com esquadrias e paredes de medida conhecida.
4. **Medida típica:** valor de referência pelo tipo e ambiente (tabela abaixo).
5. **Sem base:** não estima. Marca **conferir** e pede medição.

**Confiança**

| Nível | Quando |
|---|---|
| Alta | Cota ou escala clara, com conferência cruzada |
| Média | Escala ou proporção sem conferência cruzada |
| Baixa | Só medida típica. Mostrar **faixa**, não valor único |

**Medidas típicas de partida** — *referência inicial, a validar pela Amancio*

| Tipo e ambiente | Faixa de partida (L × A) |
|---|---|
| Janela de quarto | 1,20–1,50 × 1,00–1,20 m |
| Janela de sala | 1,50–2,50 × 1,20–1,40 m |
| Basculante / maxim-ar de banheiro | 0,60–0,80 × 0,60–0,80 m |
| Porta de giro interna | 0,70–0,90 × 2,10 m |
| Porta de correr de sala ou varanda | 2,00–3,00 × 2,10–2,20 m |

> Esses valores são ponto de partida para a estimativa grosseira. A Amancio
> deve revisar e ajustar a tabela em **Ajustes** antes do uso real.

## Linha Suprema

- As regras ficam numa tabela editável em **Ajustes**, cada uma com **fonte** e **data**.
- Resultado possível: **atende**, **não atende** ou **avaliar**.
- Medida estimada recebe no máximo **"atende (medida estimada — conferir)"**.
- Sem regra para o tipo ou sem dado suficiente: **avaliar**, nunca chute.
- Fontes encontradas até agora estão em [pesquisa-tecnica.md](pesquisa-tecnica.md#linha-suprema).

## Relação em PDF

- Cabeçalho: logo da Amancio, cliente, nº do orçamento, data, total de itens.
- Uma linha ou cartão por esquadria: imagem, código, ambiente, tipo, medidas (vão ou
  esquadria), quantidade, vidro, acabamento, persiana, Suprema, observações para o W.Vetro.
- Selos visíveis em preto e branco (impressão), não só por cor.
- Rodapé: aviso de que medidas estimadas precisam de conferência.
- **Imprimir** usa o mesmo PDF gerado: papel e arquivo ficam idênticos.

## W.Vetro

Não foi encontrada integração ou importação oficial (detalhes em
[pesquisa-tecnica.md](pesquisa-tecnica.md#wvetro)). A relação sai pronta para
**lançamento manual**, na ordem dos campos da tela do W.Vetro (precisa do print).
Se o suporte do W.Vetro confirmar algum formato de importação, ele entra como
exportação extra, sem mudar o resto.

## Modelo de dados

Esboço do formato de cada item. É o que a IA devolve e o que a tela de revisão edita.

```ts
/** Selo de confiabilidade de qualquer dado. */
type Status = "confirmado" | "estimado" | "conferir";

/** Onde o dado foi encontrado no projeto. */
interface Origem {
  arquivo: string;        // nome do arquivo enviado
  pagina: number;         // página (começa em 1)
  trecho?: string;        // texto lido no projeto, como estava escrito
  regiao?: [number, number, number, number]; // área na página (x, y, largura, altura), de 0 a 1
}

/** Um dado com selo e origem. */
interface Campo<T> {
  valor: T | null;        // null quando não há nada para afirmar
  status: Status;
  origem?: Origem;        // obrigatório quando status = "confirmado"
  base?: string;          // obrigatório quando status = "estimado": como foi calculado
  confianca?: "alta" | "media" | "baixa";
  faixa?: [T, T];         // usado em estimativa de confiança baixa
}

/** Medida sempre em milímetros, dizendo a que se refere. */
interface Medida {
  largura: number;        // mm
  altura: number;         // mm
  referencia: "vao" | "esquadria" | "nao_informado";
}

interface Esquadria {
  id: string;
  codigo: Campo<string>;          // J01, P01...
  ambiente: Campo<string>;
  tipo: Campo<"porta_giro" | "porta_correr" | "janela" | "porta_janela" | "fachada" | "outro">;
  modelo: Campo<string>;          // ex.: "janela de correr 2 folhas"
  material: Campo<"aluminio" | "outro">;
  quantidade: Campo<number>;
  medida: Campo<Medida>;
  vidro: Campo<string>;
  acabamento: Campo<string>;
  persiana: Campo<"sim" | "nao">; // null = não informado
  suprema: { resultado: "atende" | "nao_atende" | "avaliar"; fonte?: string; nota?: string };
  imagem: { tipo: "projeto" | "ilustrativa"; origem?: Origem };
  observacoesWVetro: string;
}
```

## Estrutura de pastas prevista

```
amanciosoftware/
├── src/
│   ├── app/                  Telas (início, novo, análise, revisão, relação, ajustes)
│   ├── components/           Peças de interface (selos, cartão do item, visor de página)
│   ├── lib/
│   │   ├── analise/          Chamada à IA, instruções e validação do formato
│   │   ├── pdf/              Leitura de páginas e recorte de imagens
│   │   ├── regras/           Estimativa e linha Suprema
│   │   └── relacao/          Layout do PDF da relação
│   └── data/                 Tabelas editáveis (medidas típicas, regras Suprema)
├── public/                   Logo e imagens
├── docs/                     Documentação
└── tests/                    Testes com projetos de exemplo (sem dados de cliente)
```

## Decisões

| Decisão | Situação |
|---|---|
| Revisão humana antes de gerar a relação | Proposta |
| Selo em todo dado (confirmado, estimado, conferir) | Pedido do cliente |
| Origem por página e trecho | Pedido do cliente |
| Mesma marca do site (cores, logo, fotos de obra) | Proposta |
| Tema claro e leve | Proposta |
| Um só layout para PDF e impressão | Proposta |
| Lançamento manual no W.Vetro | Até confirmar importação oficial |
| Onde ficam os dados | Pendente |
| Nome do sistema | Pendente |

## Pendências

1. Aprovar o uso da API Claude e criar a chave.
2. Quantas pessoas e computadores usam o sistema.
3. Fornecedor de perfil e catálogo técnico atual da Suprema (e se a Gold entra).
4. Print da tela de lançamento do W.Vetro.
5. 2 ou 3 projetos reais para teste.
6. Nome definitivo.
