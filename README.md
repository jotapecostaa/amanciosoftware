<div align="center">

<img src="docs/assets/logo-amancio.png" alt="Amancio Esquadrias — desde 1990" width="320">

# Amancio Scan

**Da planta à relação de esquadrias em minutos.**

Sistema interno da Amancio Esquadrias que lê projetos de arquitetura (PDF e foto)
e deixa pronta a relação de esquadrias de alumínio para orçamento no W.Vetro.

`Custo zero` · `Roda no navegador` · `Tema escuro` · `Uso interno`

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
5. **Mede pela escala da planta**, como o orçamentista com a régua: uma cota escrita
   (ex.: parede de 4,00 m) dá a escala, a largura da esquadria sai por regra de três e a
   altura vem da altura padrão do tipo (Ajustes). Na revisão há a **régua manual** no visor.
6. **Avalia a linha Suprema** pelos diagramas do catálogo técnico (largura × altura por
   pressão de vento), dizendo se precisa de perfil de reforço. Sem fonte oficial: **avaliar**.
7. **Mostra a origem** de cada dado: arquivo, página e trecho, com a região destacada.
8. **Revisão:** barra de conferência, **Próximo a conferir**, **Confirmar item** (aceita
   as estimativas de uma vez), corrigir, adicionar, remover e tirar da relação com
   **Desfazer**, categorias inteiras fora da relação, **zoom** na página (Ctrl + roda,
   duplo clique, "Ver destaque"), recorte à mão e **Copiar para o W.Vetro** (linha pronta
   para colar). Atalhos: `J` `K` `N` `E` `X` `Esc` `?`. **Analisar de novo** (com
   confirmação) apaga os itens e lê o projeto outra vez.
9. **Modelo no formato do W.Vetro** ("PORTA DE CORRER 04 FOLHAS | BANDEIRA FIXA") e
   **desenho do modelo** no estilo dele (F nos fixos, setas, V no maxim-ar, bandeira,
   peitoril, veneziana, canto), feito do que foi lido e na proporção da medida.
10. **Aprende com a revisão:** corrigir o modelo ou o tipo guarda "a IA leu X, o certo é Y",
   que entra nas próximas análises (Ajustes → O que o sistema aprendeu).
11. **Relação em PDF** com a logo oficial, cliente e nº do orçamento: **Baixar PDF**,
   **Imprimir** (o mesmo arquivo) e **Baixar planilha** (CSV que abre no Excel).
12. **Deca, o assistente** (botão no topo, com o mascote): conversa sobre o sistema e o
   projeto aberto, muda itens quando você pede (cada mudança com **Desfazer**, que volta só o
   que ele mudou) e guarda o
   que você conta na **memória**: hábito geral da Amancio ou nota de um projeto só. A memória
   entra também na leitura dos PDFs, como referência: o que o projeto mostra sempre vence.
   Cada projeto tem a sua conversa. Usa a chave grátis do Gemini (1 consulta por mensagem, em
   modo rápido: pouco raciocínio e no máximo 45 s por tentativa) ou, opcional, a chave grátis do
   **Groq** (Ajustes → Deca mais rápido), que tem limite próprio e não gasta a cota da análise; se o
   limite do Groq acabar, o Gemini responde no lugar. Enquanto pensa, mostra se o Google está lotado
   e tem **Parar**. Conversa e memória ficam no computador e vão no backup (as chaves não vão).
13. **Cota grátis de hoje**: quantas consultas ao Gemini foram feitas hoje, por modelo, e
   quando renova (meia-noite do Pacífico, 04:00 ou 05:00 de Brasília). O Google não informa
   quanto resta; o limite do dia aparece quando o próprio Google avisa, ou você digita o
   número que vê no AI Studio. Contado neste computador. Em Ajustes, na Análise e no Início.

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

- A leitura usa o **Gemini do Google, plano grátis**. Lê em partes de até 10 páginas, 3 ao mesmo tempo
  (cada consulta tem no máximo 10 min; a tela mostra há quanto tempo espera o Google), e
  salva cada um na hora: se o limite diário acabar, a análise continua no dia seguinte de onde parou.
  O recorte dos desenhos junta até 5 páginas por consulta, para gastar menos da cota do dia.
  Toda página entra na leitura, mesmo a que a IA esquecer no mapa. **Parar análise** guarda
  o que já foi lido; ao continuar, o PDF já enviado ao Google (vale 48 h) não sobe de novo.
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
| `npm run e2e` | Testes no navegador, incluindo todas as larguras e acessibilidade |
| `npm run e2e:producao` | Os fluxos principais na versão de produção (como no Cloudflare) |
| `npm run deploy` | Confere tudo e publica no Cloudflare Pages (precisa de `npx wrangler login`) |
| `node scripts/gerar-fixture.mjs` | Regera o projeto fictício de testes |
| `node scripts/capturar.mjs <url> <pasta> 375 1440` | Captura telas para conferência |

## Publicar no Cloudflare Pages

O app é um site estático: o **plano grátis** do Cloudflare Pages basta. Testado na
versão de produção (`npm run e2e:producao`). Escolha **um** dos dois caminhos.

### Caminho A — pelo painel, ligado ao GitHub (recomendado)

Cada `git push` na `main` publica sozinho.

1. Entre em [dash.cloudflare.com](https://dash.cloudflare.com) (crie a conta grátis se não tiver).
2. **Workers & Pages → Create → Pages → Connect to Git**.
3. Autorize o GitHub e escolha o repositório **jotapecostaa/amanciosoftware**
   (privado funciona: dê acesso a ele quando o GitHub perguntar).
4. Configuração do build:

| Campo | Valor |
|---|---|
| Production branch | `main` |
| Framework preset | **None** |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Variável de ambiente | `NODE_VERSION` = `24` |

5. **Save and Deploy**. Em ~1 minuto o endereço fica pronto: `https://amancio-scan.pages.dev`
   (ou o nome que o Cloudflare sugerir).
6. Abra o endereço, vá em **Ajustes** e cole a chave grátis do Gemini.

### Caminho B — pela linha de comando

```bash
npx wrangler login     # uma vez: abre o navegador para entrar na conta Cloudflare
npm run deploy         # confere tudo (lint, tipos, testes, build) e publica dist/
```

### Depois de publicar

- **Domínio próprio (opcional):** no projeto do Pages, **Custom domains → Set up a custom
  domain** (ex.: `scan.amancioesquadrias.com.br`).
- **Restringir acesso (opcional, grátis):** **Zero Trust → Access → Applications** e libere
  só os e-mails da Amancio. Sem isso, quem tiver o endereço abre o app (os dados ficam
  no navegador de cada um, não no servidor).
- `public/_headers` já deixa o site fora do Google (`noindex`) e com cache longo nos arquivos.
  Sem `404.html`, o Pages entrega o app em qualquer endereço (recarregar uma tela funciona).
- **Os dados ficam no navegador de cada computador.** Ao trocar de PC, use **Ajustes → Backup**.
  Ao salvar o primeiro projeto, o sistema pede ao navegador para não apagar os dados quando o
  disco enche; Ajustes → Backup mostra o espaço usado e se está protegido.
- Site atualizado com a aba aberta: a tela recarrega sozinha uma vez para pegar a versão nova.
  O backup leva os PDFs e fotos originais; a imagem de cada página é refeita na importação
  (o arquivo fica bem menor, e importar demora um pouco mais).

## Estrutura do código

```
src/
├── app/                    Telas (uma pasta por tela, carregadas sob demanda)
│   ├── inicio/             Promessa, área de soltar arquivos, lista de projetos
│   ├── novo/               Cliente, nº do orçamento, arquivos e miniaturas; validação
│   ├── analise/            Progresso por etapa, limite diário, escolha da IA
│   ├── revisao/            Visor da página, lista, editor, filtros, edição (funções puras)
│   ├── relacao/            Prévia do PDF, baixar e imprimir
│   ├── ajustes/            Gemini e cota de hoje, regras Suprema, medidas típicas, memória, categorias, backup
│   ├── deca/               Assistente: painel, mascote, instrução, ações (com desfazer), conversa
│   ├── Layout.tsx          Topo com logo, navegação e o Deca; rodapé de uma linha
│   └── rotas.tsx           Mapa de rotas
├── assets/deca/            Mascote do Deca sem fundo (rosto e corpo, WebP)
├── components/             Peças reutilizáveis: Selo, Miniatura, AreaSoltar, DadosProjeto, logo, ui/
├── data/                   Tabelas de fábrica: regras Suprema, medidas típicas, categorias
├── lib/
│   ├── dominio/            Tipos, esquemas da IA, regras dos selos, ordem, item vazio
│   ├── analise/            Contrato da IA, Gemini, instruções, fila, execução, uso da cota, simulado
│   ├── regras/             Unidades (texto → mm), escala (régua), estimativa, Suprema, cruzamento
│   ├── pdf/                Páginas do PDF em imagem, recortes, fotos
│   ├── relacao/            Layout e geração do PDF, imagens, impressão
│   ├── db/                 Banco local (Dexie), repositório, backup
│   ├── aprendizado.ts      Correções da revisão que entram nas próximas análises
│   ├── memoria.ts          Memória do Deca (geral × do projeto) e o trecho da instrução
│   ├── formatos.ts         Datas, medidas e rótulos em português
└── styles/                 Tokens de cor (tema escuro) e estilos globais
tests/
├── unit/                   Vitest (regras, banco, análise, PDF, componentes)
├── e2e/                    Playwright (fluxos, responsivo, acessibilidade)
└── fixtures/               Projeto FICTÍCIO de teste (sem dado de cliente)
docs/                       Design, plano, pesquisa técnica
```

Todo arquivo começa com um comentário dizendo o que faz.

**Marca:** a logo foi conferida com a oficial da Amancio Esquadrias (Joinville-SC):
quadro e cantos em ardósia `#3D5469`, "Amancio" em marinho `#001C51`, "ESQUADRIAS" em
ardósia e "desde 1990" em verde `#18BC9C`. O topo usa a versão vetorial; o PDF usa a
imagem oficial (`public/marca/logo-amancio.png`).

## Tecnologia

Tudo gratuito. Versões fixas no `package.json`.

| Parte | Escolha |
|---|---|
| Base | Vite 8 · React 19 · TypeScript 6 · React Router 8 |
| Visual | Tailwind CSS 4 · Lucide · DM Sans · View Transitions (troca de tela suave) |
| Leitura dos projetos | Gemini API, plano grátis (`@google/genai` 3) |
| PDF do projeto | `pdfjs-dist` 6 |
| Dados | IndexedDB (Dexie 4), backup em JSON |
| Validação | Zod 4 (também gera o formato fixo da resposta da IA) |
| Relação em PDF | `@react-pdf/renderer` 4 |
| Testes | Vitest 5 · Playwright 1.65 · axe-core |
| Hospedagem | Cloudflare Pages (grátis) |

## Testes

- **266 testes unitários:** selos, leitura de medidas (`1,20 x 1,00`, `120x100`,
  `1.200 x 1.000 mm`...), Suprema, cruzamento, banco e backup, análise com retomada
  após limite diário, resposta inválida da IA, geração e leitura do PDF.
- **48 testes ponta a ponta:** envio (inclusive arquivo de 51 MB recusado), análise,
  revisão (edição, desfazer, próximo a conferir, zoom, copiar, atalhos, celular),
  relação (PDF, planilha, imprimir), ajustes, início. 23 deles também na versão de produção.
- **Varredura completa:** 5 telas × 320/375/768/1024/1440 px, sem
  rolagem lateral nem erro no console, e checagem de acessibilidade (axe, WCAG AA).

## Pendências

| Pendência | Enquanto não chega |
|---|---|
| Primeira análise com a chave real do Gemini | Formato da resposta testado só com IA simulada |
| Fornecedor confirmar perfis SU- e pressão de ensaio | Suprema usa os diagramas do catálogo Alcoa 2004 (pressão padrão 80 kg/m²) |
| Print da tela de lançamento do W.Vetro | Colunas na ordem padrão |
| 2 ou 3 projetos reais | Qualidade da leitura real ainda sem prova |
| Validação das alturas padrão e medidas típicas | Tabela de partida (editável em Ajustes) |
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
