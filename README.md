<div align="center">

<img src="docs/assets/logo-amancio.png" alt="Amancio Esquadrias — desde 1990" width="320">

# Amancio Scan

**Da planta à relação de esquadrias em minutos.**

Sistema interno da Amancio Esquadrias que lê projetos de arquitetura e deixa pronta
a relação de esquadrias de alumínio para orçamento no W.Vetro.

`Status: design em aprovação` · `Custo zero` · `Uso interno`

</div>

---

## Sumário

- [O problema](#o-problema)
- [O que o sistema faz](#o-que-o-sistema-faz)
- [Como funciona](#como-funciona)
- [Princípio: confirmado, estimado, conferir](#princípio-confirmado-estimado-conferir)
- [Telas](#telas)
- [Tecnologia](#tecnologia)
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
   - quantidade e medidas, dizendo se a medida é do **vão** ou da **esquadria**, em milímetros
   - vidro, acabamento e demais especificações
   - persiana integrada: sim, não ou não informado
   - imagem do modelo, recortada do projeto quando existir (ou marcada como ilustrativa)
   - observações para achar o modelo e lançar no W.Vetro
4. **Estima** medidas que faltam, com base, faixa e grau de confiança.
5. **Avalia a linha Suprema**: atende, não atende ou "avaliar", sempre com a fonte citada.
6. **Mostra a origem** de cada informação (arquivo, página e trecho do projeto).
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

Tudo roda no navegador. A leitura dos projetos usa o **Gemini do Google, no plano
grátis**. Os dados ficam salvos no próprio computador, com backup em arquivo.

A revisão humana é obrigatória. O sistema adianta o trabalho, quem decide é o orçamentista.

## Princípio: confirmado, estimado, conferir

Todo dado aparece com um selo. Isso vale na tela e no PDF impresso.

| Selo | Significado | Exemplo |
|---|---|---|
| **Confirmado** | Está escrito no projeto. Mostra a página de origem. | `1.200 × 1.000 mm (vão) — pág. 3, quadro de esquadrias` |
| **Estimado** | Calculado pelo contexto. Mostra base, faixa e confiança. | `1.400–1.600 × 1.100–1.300 mm — confiança baixa, proporção da fachada` |
| **Conferir** | Falta dado ou há contradição. Não dá para afirmar nada. | `Material não informado — pode não ser alumínio` |

> Medida estimada **nunca** sai como medida confirmada e precisa ser conferida
> antes de fechar o orçamento ou fabricar.

## Telas

```
┌──────────────────────────────────────────────────────────────┐
│ 1. Início       Promessa + área para soltar arquivos         │
│ 2. Novo         Cliente · nº do orçamento · arquivos         │
│ 3. Análise      Progresso por etapa                          │
│ 4. Revisão      Página do projeto  │  Itens com selos        │
│                 (trecho destacado) │  editar · filtrar       │
│ 5. Relação      Prévia do PDF · Baixar · Imprimir            │
│    Ajustes      Chave Gemini · regras Suprema · backup       │
└──────────────────────────────────────────────────────────────┘
```

## Tecnologia

Tudo gratuito. Versões conferidas em 30/11/2026.

| Parte | Escolha |
|---|---|
| Base | Vite 8 · React 19 · TypeScript 7 · React Router 8 |
| Visual | Tailwind CSS 4 · Motion 14 · Lucide |
| Leitura dos projetos | Gemini API, plano grátis (`@google/genai` 3) |
| PDF do projeto | `pdfjs-dist` 6 (páginas, miniaturas, recortes) |
| Dados | IndexedDB no navegador (Dexie 4), com backup em arquivo |
| Validação | Zod 4 |
| Revisão | TanStack Table 9 |
| Relação em PDF | `@react-pdf/renderer` 4 |
| Testes | Vitest 5 · Playwright 1.65 |
| Hospedagem | Cloudflare Pages, plano grátis |

## Estrutura do repositório

```
amanciosoftware/
├── README.md                     Este arquivo
├── .gitignore                    O que nunca vai para o GitHub (chaves, projetos de clientes)
├── .gitattributes                Padroniza quebras de linha
└── docs/
    ├── pesquisa-tecnica.md       W.Vetro, linha Suprema e fontes consultadas
    ├── superpowers/specs/        Documento de design
    └── assets/
        └── logo-amancio.png      Logo oficial
```

O código entra depois que o design for aprovado. A estrutura prevista está no
[documento de design](docs/superpowers/specs/2026-11-30-amancio-scan-design.md#15-estrutura-de-pastas).

## Documentação

- [Documento de design](docs/superpowers/specs/2026-11-30-amancio-scan-design.md):
  arquitetura, análise com IA, estimativas, Suprema, modelo de dados, telas, PDF, testes.
- [Pesquisa técnica](docs/pesquisa-tecnica.md): W.Vetro, linha Suprema, fontes.

## Roteiro

- [x] Pesquisa inicial (W.Vetro, linha Suprema, logo)
- [x] Decisões: nome, custo zero, IA grátis, dados no navegador
- [x] Documento de design
- [ ] Design aprovado
- [ ] Plano de execução
- [ ] Base do sistema (marca, telas, envio de arquivos)
- [ ] Análise com IA + revisão
- [ ] Estimativas e regras da linha Suprema
- [ ] Relação em PDF e impressão
- [ ] Testes com projetos reais

## Pendências

Nenhuma impede o início do desenvolvimento.

| Pendência | Sem ela, o sistema... |
|---|---|
| Chave grátis do Gemini (Google AI Studio) | Funciona, menos a análise automática |
| Catálogo técnico atual da Suprema do fornecedor | Mostra só "avaliar" na Suprema |
| Print da tela de lançamento do W.Vetro | Usa a ordem de colunas padrão |
| 2 ou 3 projetos reais | Fica testado só com projeto fictício |
| Validação das medidas típicas | Usa a tabela de partida |

---

<div align="center">

Amancio Esquadrias de Alumínio · Joinville-SC · desde 1990<br>
Uso interno.

</div>
