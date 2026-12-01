<div align="center">

<img src="docs/assets/logo-amancio.png" alt="Amancio Esquadrias — desde 1990" width="320">

# Amancio Scan

**Da planta à relação de esquadrias em minutos.**

Sistema interno da Amancio Esquadrias que lê projetos de arquitetura (PDF e foto)
e deixa pronta a relação de esquadrias de alumínio para orçamento no W.Vetro.

`Custo zero` · `Roda no navegador` · `Tema claro e escuro` · `Uso interno`

</div>

---

## Sumário

- [O que faz](#o-que-faz)
- [Como funciona](#como-funciona)
- [Confirmado, estimado, conferir](#confirmado-estimado-conferir)
- [Começar a usar](#começar-a-usar)
- [Rodar no computador (desenvolvimento)](#rodar-no-computador-desenvolvimento)
- [Publicar no Cloudflare Pages](#publicar-no-cloudflare-pages)
- [Estrutura do código](#estrutura-do-código)
- [Tecnologia](#tecnologia)
- [Testes](#testes)
- [Pendências](#pendências)
- [Documentação](#documentação)

---

## O que faz

1. **Recebe** PDFs e fotos do projeto (planta, quadro de esquadrias, detalhes).
2. **Separa só as esquadrias de alumínio.** Outro material fica fora da relação, visível
   para conferência. Material não informado vira **conferir**, sem suposição.
3. **Organiza cada esquadria:** código, ambiente, tipo e modelo, quantidade, medida
   (vão ou esquadria, em mm), vidro, acabamento, persiana integrada, imagem e
   observações para o W.Vetro.
4. **Estima medidas que faltam** (cota, escala, proporção ou medida típica), com base,
   confiança e faixa. Nunca como medida confirmada.
5. **Avalia a linha Suprema** por regra cadastrada com fonte. Sem fonte confiável: **avaliar**.
6. **Mostra a origem** de cada dado: arquivo, página e trecho, com a região destacada.
7. **Revisão:** corrigir, confirmar estimativas, adicionar, remover, tirar categorias
   inteiras da relação, recortar o desenho à mão. Atalhos `J` `K` `E` `X`.
8. **Relação em PDF** com a logo, cliente e nº do orçamento. **Baixar** ou **imprimir**
   (o mesmo arquivo).

## Como funciona

```mermaid
flowchart LR
    A[PDFs e fotos] --> B[Mapa das páginas]
    B --> C[Esquadrias de alumínio<br/>bloco a bloco]
    C --> D[Desenhos recortados]
    D --> E[Regras: repetidos,<br/>cruzamento, Suprema]
    E --> F[Revisão humana]
    F --> G[Relação em PDF]
    G --> H[Lançamento no W.Vetro]
```

- A leitura usa o **Gemini do Google, plano grátis**. O progresso é salvo bloco a bloco:
  se o limite diário acabar, a análise continua no dia seguinte de onde parou.
- Tudo fica **neste computador** (banco do navegador), com **backup** em arquivo.
- A IA lê e extrai. Quem decide a linha Suprema é a **regra no código**, nunca a IA.

## Confirmado, estimado, conferir

| Selo | Quando | O que aparece |
|---|---|---|
| **Confirmado** | Está escrito no projeto | Página e trecho de origem |
| **Estimado** | Calculado pelo contexto | Base, confiança e, se baixa, faixa (mín.–máx.) |
| **Conferir** | Falta dado ou há contradição | O motivo |
| **Editado** | Digitado na revisão | — |

O selo aparece na tela (ícone + texto) e no PDF (escrito ao lado do dado, legível em
preto e branco). O rodapé de toda página do PDF lembra:
*"Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação."*

## Começar a usar

1. Abra o Amancio Scan e vá em **Ajustes**.
2. Clique em **Criar chave grátis** (Google AI Studio, com conta Google, sem cartão).
3. Cole a chave, clique em **Salvar chave** e depois em **Testar chave**.
4. Em **Início**, arraste os arquivos do projeto e siga.

> **Plano grátis do Gemini:** o Google pode usar o conteúdo enviado para melhorar os
> produtos dele, e revisores humanos podem ler.
> A chave fica só no navegador e não vai no backup.

**Sem chave?** Adicione `?simulado=1` no endereço (ex.: `/novo?simulado=1`) para ver o
fluxo completo com o projeto fictício de testes.

## Rodar no computador (desenvolvimento)

Precisa do **Node 24** e do **Google Chrome** instalado (usado nos testes).

```bash
npm install
npm run dev          # http://localhost:5173
npm run check        # lint + tipos + testes unitários + build
npm run e2e          # testes ponta a ponta (Chrome)
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera o site estático em `dist/` |
| `npm run check` | Lint, tipos, testes unitários e build: tudo precisa passar |
| `npm run e2e` | Testes no navegador, incluindo todas as larguras, os dois temas e acessibilidade |
| `node scripts/gerar-fixture.mjs` | Regera o projeto fictício de testes |
| `node scripts/capturar.mjs <url> <pasta> 375:claro 1440:escuro` | Captura telas para conferência |

## Publicar no Cloudflare Pages

O app é um site estático: o plano grátis do Cloudflare Pages basta.

1. Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**.
2. Repositório `jotapecostaa/amanciosoftware`, branch `main`.
3. Configuração:

| Campo | Valor |
|---|---|
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Variável `NODE_VERSION` | `24` |

`public/_headers` deixa o site fora do Google (`noindex`) e com cache longo nos arquivos.
Sem `404.html`, o Pages entrega o app em qualquer endereço (as rotas funcionam ao recarregar).

## Estrutura do código

```
src/
├── app/                    Telas (uma pasta por tela, carregadas sob demanda)
│   ├── inicio/             Promessa, área de soltar arquivos, lista de projetos
│   ├── novo/               Cliente, nº do orçamento, arquivos e miniaturas; validação
│   ├── analise/            Progresso por etapa, limite diário, escolha da IA
│   ├── revisao/            Visor da página, lista, editor, filtros, edição (funções puras)
│   ├── relacao/            Prévia do PDF, baixar e imprimir
│   ├── ajustes/            Gemini, regras Suprema, medidas típicas, categorias, backup
│   ├── Layout.tsx          Topo com logo, navegação e tema
│   └── rotas.tsx           Mapa de rotas
├── components/             Peças reutilizáveis: Selo, Miniatura, AreaSoltar, logo, tema, ui/
├── data/                   Tabelas de fábrica: regras Suprema, medidas típicas, categorias
├── lib/
│   ├── dominio/            Tipos, esquemas da IA, regras dos selos, ordem, item vazio
│   ├── analise/            Contrato da IA, Gemini, instruções, fila, execução, simulado
│   ├── regras/             Unidades (texto → mm), estimativa, Suprema, cruzamento
│   ├── pdf/                Páginas do PDF em imagem, recortes, fotos
│   ├── relacao/            Layout e geração do PDF, imagens, impressão
│   ├── db/                 Banco local (Dexie), repositório, backup
│   ├── formatos.ts         Datas, medidas e rótulos em português
│   └── tema.ts             Tema claro/escuro
└── styles/                 Tokens de cor dos dois temas e estilos globais
tests/
├── unit/                   Vitest (regras, banco, análise, PDF, componentes)
├── e2e/                    Playwright (fluxos, responsivo, acessibilidade)
└── fixtures/               Projeto FICTÍCIO de teste (sem dado de cliente)
docs/                       Design, plano, pesquisa técnica
```

Todo arquivo começa com um comentário dizendo o que faz.

## Tecnologia

Tudo gratuito. Versões fixas no `package.json`.

| Parte | Escolha |
|---|---|
| Base | Vite 8 · React 19 · TypeScript 6 · React Router 8 |
| Visual | Tailwind CSS 4 · Lucide · DM Sans |
| Leitura dos projetos | Gemini API, plano grátis (`@google/genai` 3) |
| PDF do projeto | `pdfjs-dist` 6 |
| Dados | IndexedDB (Dexie 4), backup em JSON |
| Validação | Zod 4 (também gera o formato fixo da resposta da IA) |
| Relação em PDF | `@react-pdf/renderer` 4 |
| Testes | Vitest 5 · Playwright 1.65 · axe-core |
| Hospedagem | Cloudflare Pages (grátis) |

## Testes

- **101 testes unitários:** selos, leitura de medidas (`1,20 x 1,00`, `120x100`,
  `1.200 x 1.000 mm`...), Suprema, cruzamento, banco e backup, análise com retomada
  após limite diário, resposta inválida da IA, geração e leitura do PDF.
- **19+ testes ponta a ponta:** envio (inclusive arquivo de 51 MB recusado), análise,
  revisão (edição, categorias, atalhos, celular), relação (baixar e imprimir), ajustes.
- **Varredura completa:** 5 telas × 320/375/768/1024/1440 px × tema claro e escuro, sem
  rolagem lateral nem erro no console, e checagem de acessibilidade (axe, WCAG AA).

## Pendências

| Pendência | Enquanto não chega |
|---|---|
| Primeira análise com a chave real do Gemini | Formato da resposta testado só com IA simulada |
| Catálogo técnico atual da Suprema do fornecedor | Suprema mostra só "avaliar" com referências antigas/não oficiais |
| Print da tela de lançamento do W.Vetro | Colunas na ordem padrão |
| 2 ou 3 projetos reais | Qualidade da leitura real ainda sem prova |
| Validação das medidas típicas | Tabela de partida (editável em Ajustes) |
| Confirmar se o W.Vetro é lançado em mm | Tudo em mm |

## Documentação

- [Documento de design](docs/superpowers/specs/2026-11-30-amancio-scan-design.md)
- [Plano de implementação](docs/superpowers/plans/2026-11-30-amancio-scan.md)
- [Pesquisa técnica](docs/pesquisa-tecnica.md): W.Vetro, linha Suprema, Gemini, fontes

---

<div align="center">

Amancio Esquadrias de Alumínio · Joinville-SC · desde 1990<br>
Uso interno.

</div>
