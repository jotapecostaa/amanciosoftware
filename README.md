<div align="center">

<img src="docs/assets/logo-amancio.png" alt="Amancio Esquadrias — desde 1990" width="320">

# Esquadro

**Da planta à relação de esquadrias em minutos.**

Sistema interno da Amancio Esquadrias para analisar projetos de arquitetura e deixar
pronta a relação de esquadrias de alumínio para orçamento no W.Vetro.

`Status: planejamento` · `Nome provisório` · `Uso interno`

</div>

---

## Sumário

- [O problema](#o-problema)
- [O que o sistema faz](#o-que-o-sistema-faz)
- [Como funciona](#como-funciona)
- [Princípio: confirmado, estimado, conferir](#princípio-confirmado-estimado-conferir)
- [Telas](#telas)
- [Tecnologia proposta](#tecnologia-proposta)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)
- [Roteiro](#roteiro)
- [Pendências](#pendências)

---

## O problema

Projetos grandes chegam em PDF ou foto: plantas baixas, quadros de esquadrias,
detalhes e especificações. Cada projeto vem diferente. Alguns trazem a relação
completa, com foto e vidro especificado. Outros não trazem nem as medidas.

Hoje alguém lê tudo à mão, separa o que é alumínio, anota código, ambiente, tipo,
medida e quantidade, e só depois monta o orçamento no **W.Vetro**. É lento e fácil
de errar.

## O que o sistema faz

1. **Recebe** PDFs e fotos do projeto.
2. **Identifica** só as esquadrias de alumínio. O que não deixa claro que é
   alumínio é sinalizado para conferência, sem suposição.
3. **Organiza** cada esquadria com:
   - código do projeto (J01, P01...)
   - ambiente
   - tipo e modelo (porta de giro, porta de correr, janela, porta-janela, fachada...)
   - quantidade e medidas, dizendo se a medida é do **vão** ou da **esquadria**, sempre com unidade
   - vidro, acabamento e demais especificações
   - persiana integrada: sim, não ou não informado
   - imagem do modelo, recortada do projeto quando existir (ou marcada como ilustrativa)
   - observações para achar o modelo e lançar no W.Vetro
4. **Estima** medidas que faltam, com base, faixa e grau de confiança.
5. **Avalia a linha Suprema**: atende, não atende ou "avaliar", sempre com a fonte citada.
6. **Mostra a origem** de cada informação (página e trecho do projeto).
7. **Permite revisar**: corrigir, adicionar, remover e filtrar categorias.
8. **Gera a relação** em PDF com a logo da Amancio, o cliente e o nº do orçamento,
   pronta para baixar ou imprimir.

## Como funciona

```mermaid
flowchart LR
    A[PDFs e fotos<br/>do projeto] --> B[Leitura das páginas]
    B --> C[Identificação das<br/>esquadrias de alumínio]
    C --> D[Extração dos dados<br/>com página de origem]
    D --> E[Estimativa das<br/>medidas que faltam]
    E --> F[Avaliação<br/>linha Suprema]
    F --> G[Revisão humana<br/>corrigir · filtrar · aprovar]
    G --> H[Relação em PDF<br/>baixar ou imprimir]
    H --> I[Lançamento manual<br/>no W.Vetro]
```

A revisão humana é obrigatória. O sistema adianta o trabalho, quem decide é o orçamentista.

## Princípio: confirmado, estimado, conferir

Todo dado aparece com um selo. Isso vale na tela e no PDF impresso.

| Selo | Significado | Exemplo |
|---|---|---|
| **Confirmado** | Está escrito no projeto. Mostra a página de origem. | `1,20 × 1,00 m (vão) — pág. 3, quadro de esquadrias` |
| **Estimado** | Calculado pelo contexto. Mostra base, faixa e confiança. | `≈ 1,50 × 1,20 m (faixa 1,40–1,60) — confiança baixa, proporção da fachada` |
| **Conferir** | Falta dado ou há contradição. Não dá para afirmar nada. | `Material não informado — pode não ser alumínio` |

> Medida estimada **nunca** sai como medida confirmada e precisa ser conferida
> antes de fechar o orçamento ou fabricar.

## Telas

```
┌──────────────────────────────────────────────────────────────┐
│ 1. Início       Promessa + área para soltar arquivos         │
│ 2. Novo         Cliente · nº do orçamento · arquivos         │
│ 3. Análise      Progresso por etapa                          │
│ 4. Revisão      Página do projeto  │  Item extraído + selos  │
│                 (trecho destacado) │  editar · filtrar       │
│ 5. Relação      Prévia do PDF · Baixar · Imprimir            │
│    Ajustes      Regras Suprema · categorias · notas W.Vetro  │
└──────────────────────────────────────────────────────────────┘
```

## Tecnologia proposta

> Proposta inicial. As versões das bibliotecas são conferidas na hora da instalação.

| Parte | Escolha | Motivo |
|---|---|---|
| Aplicação | Next.js + TypeScript | Mesma base do site da Amancio; precisa de servidor para proteger a chave da IA |
| Visual | Tailwind CSS + Motion + ícones Lucide | Marca igual à do site, animações suaves |
| Leitura de PDF | `pdfjs-dist` | Renderiza páginas e recorta as imagens das esquadrias |
| Análise | API Claude (Anthropic), leitura de PDF e imagem | Extrai os dados num formato fixo, com página de origem |
| Validação | `zod` | Garante que todo item tenha os campos e selos esperados |
| Tabela de revisão | TanStack Table | Filtros, ordenação e edição rápida |
| Relação em PDF | `@react-pdf/renderer` | Um único layout para baixar e imprimir |
| Dados | A definir (navegador ou banco na nuvem) | Depende de quantas pessoas usam o sistema |

## Estrutura do repositório

```
amanciosoftware/
├── README.md                  Este arquivo
├── .gitignore                 O que nunca vai para o GitHub (chaves, projetos de clientes)
├── .gitattributes             Padroniza quebras de linha
└── docs/
    ├── planejamento.md        Escopo, fluxo, modelo de dados e decisões
    ├── pesquisa-tecnica.md    W.Vetro, linha Suprema e fontes consultadas
    └── assets/
        └── logo-amancio.png   Logo oficial
```

O código entra depois que o planejamento for aprovado. A estrutura de pastas
prevista está em [docs/planejamento.md](docs/planejamento.md#estrutura-de-pastas-prevista).

## Documentação

- [Planejamento](docs/planejamento.md): escopo, fluxo, regras de estimativa, modelo de dados.
- [Pesquisa técnica](docs/pesquisa-tecnica.md): W.Vetro, linha Suprema, fontes.

## Roteiro

- [x] Pesquisa inicial (W.Vetro, linha Suprema, logo)
- [x] Proposta de estrutura e fluxo
- [ ] Respostas às pendências
- [ ] Documento de design aprovado
- [ ] Plano de execução
- [ ] Base do sistema (marca, telas, envio de arquivos)
- [ ] Análise com IA + revisão
- [ ] Estimativas e regras da linha Suprema
- [ ] Relação em PDF e impressão
- [ ] Testes com projetos reais

## Pendências

| # | Pendência | Por que importa |
|---|---|---|
| 1 | Aprovar uso da API Claude (paga por análise) e criar a chave | Sem ela não há análise automática |
| 2 | Quantas pessoas e computadores usam | Define se os dados ficam no navegador ou num banco |
| 3 | Fornecedor de perfil e catálogo técnico atual da Suprema | As regras precisam de fonte oficial atual |
| 4 | Print da tela de lançamento do W.Vetro | Ordem dos campos na relação |
| 5 | 2 ou 3 projetos reais para teste | Única forma de validar a análise |
| 6 | Nome definitivo (Esquadro, Prumo ou outro) | Marca do sistema |

---

<div align="center">

Amancio Esquadrias de Alumínio · Joinville-SC · desde 1990<br>
Uso interno.

</div>
