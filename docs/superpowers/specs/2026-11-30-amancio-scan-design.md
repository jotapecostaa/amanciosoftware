# Amancio Scan — Documento de design

> **Status: aprovado e construído.** Data: 30/11/2026.
> Convenção: **[confirmado]** fonte oficial · **[decisão]** escolha tomada · **[conferir]** depende de dado ou teste.

## Sumário

1. [Intenção](#1-intenção)
2. [Metas, não metas e o que seria fracasso](#2-metas-não-metas-e-o-que-seria-fracasso)
3. [Restrições](#3-restrições)
4. [Abordagens](#4-abordagens)
5. [Arquitetura](#5-arquitetura)
6. [Bibliotecas](#6-bibliotecas)
7. [Análise com IA](#7-análise-com-ia)
8. [Estimativa de medidas](#8-estimativa-de-medidas)
9. [Linha Suprema](#9-linha-suprema)
10. [Modelo de dados](#10-modelo-de-dados)
11. [Telas e experiência](#11-telas-e-experiência)
12. [Relação em PDF e impressão](#12-relação-em-pdf-e-impressão)
13. [W.Vetro](#13-wvetro)
14. [Verificação](#14-verificação)
15. [Estrutura de pastas](#15-estrutura-de-pastas)
16. [Decisões do cliente](#16-decisões-do-cliente)
17. [Deixado para quem constrói](#17-deixado-para-quem-constrói)
18. [Pendências que não bloqueiam o início](#18-pendências-que-não-bloqueiam-o-início)

---

## 1. Intenção

A Amancio Esquadrias (Joinville-SC, desde 1990) monta os orçamentos no **W.Vetro**.
Projetos grandes chegam em PDF ou foto, e cada um vem diferente. Separar à mão as
esquadrias de alumínio, com código, ambiente, tipo, medida e quantidade, toma tempo
e gera erro.

O **Amancio Scan** lê o projeto, organiza as esquadrias de alumínio e entrega uma
relação revisada, em PDF, pronta para lançar no W.Vetro.

**Sucesso:** o orçamentista lança no W.Vetro direto da relação, sem voltar ao
projeto, a não ser nos itens marcados como **estimado** ou **conferir**.

## 2. Metas, não metas e o que seria fracasso

**Metas**

- Ler PDF (planta, quadro de esquadrias, detalhes, memorial) e foto.
- Listar só as esquadrias de alumínio. Material duvidoso vira **conferir**.
- Para cada esquadria: código, ambiente, tipo e modelo, quantidade, medida (vão ou
  esquadria, com unidade), vidro, acabamento, persiana (sim, não ou não informado),
  imagem (do projeto ou ilustrativa) e observações para o W.Vetro.
- Estimar medida faltante com base, confiança e faixa.
- Avaliar a linha Suprema com regra e fonte; sem dado, **avaliar**.
- Mostrar página e trecho de origem de cada dado.
- Revisar: editar, adicionar, remover e filtrar categorias.
- Gerar a relação em PDF (logo, cliente, nº do orçamento), baixar e imprimir.

**Não metas**

- Calcular preço (continua no W.Vetro).
- Lançar no W.Vetro automaticamente (não há integração oficial, ver §13).
- Liberar medida para fabricação.
- Login, várias empresas, controle de usuários.

**Seria fracasso, mesmo funcionando**

- Medida estimada aparecer como confirmada.
- Esquadria de outro material entrar como alumínio sem aviso.
- Esquadria do projeto sumir sem aviso.
- Sistema que custe dinheiro por uso.

## 3. Restrições

| Restrição | Origem |
|---|---|
| **Custo zero** de IA, hospedagem e banco | Cliente |
| Uso interno, sem exigência alta de segurança | Cliente |
| Gemini grátis: até 50 MB e 1.000 páginas por PDF | [confirmado] documentação Google |
| Gemini grátis: limites por minuto e por dia, variam por modelo, aparecem no AI Studio | [confirmado] documentação Google |
| Gemini grátis: o Google pode usar o conteúdo enviado para melhorar seus produtos, e revisores humanos podem ler | [confirmado] termos do Gemini API; aceito pelo cliente |
| Files API do Gemini guarda arquivos por 48 h | [confirmado] documentação Google |
| Tudo que vai para a tela final precisa de evidência de teste | Cliente |

## 4. Abordagens

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A** | **App só no navegador.** Site estático, a IA é chamada direto do navegador, dados no próprio navegador | Grátis, sem servidor, rápido, fácil de publicar | A chave do Gemini fica salva no navegador de quem usa |
| B | Site com servidor (Next.js no Cloudflare Workers) que guarda a chave | Chave escondida | Mais peças, limites do plano grátis de Workers, mais manutenção |
| C | Programa instalado no PC (Electron/Tauri) | Funciona sem navegador | Instalação e atualização em cada PC, mais pesado |

**[decisão] Abordagem A.** O cliente pediu custo zero e disse que segurança alta não é
necessária. A chave é da própria empresa, digitada uma vez em **Ajustes**, e nunca vai
para o código. O SDK oficial do Gemini suporta navegador com chave [confirmado].
Se um dia precisar esconder a chave, dá para colocar um servidor pequeno na frente
sem mudar as telas.

## 5. Arquitetura

```mermaid
flowchart TB
    subgraph Navegador["Navegador (tudo roda aqui)"]
        UI[Telas React]
        PDF[pdfjs: páginas, miniaturas e recortes]
        IA[Módulo de análise]
        REG[Regras: estimativa e Suprema]
        DB[(IndexedDB via Dexie)]
        REL[Gerador da relação em PDF]
    end
    G[(Gemini API grátis)]
    UI --> PDF --> DB
    UI --> IA --> G
    IA --> REG --> DB
    DB --> UI
    UI --> REL
```

- **Hospedagem:** Cloudflare Pages, plano grátis [decisão], o mesmo do site da Amancio.
- **Dados:** IndexedDB do navegador (projetos, arquivos, páginas renderizadas, itens,
  ajustes) [decisão]. Botão de **backup** exporta e importa um arquivo.
  Se depois precisar usar em vários PCs, migra para Supabase grátis.
- **Troca de IA:** o módulo de análise tem uma interface única (`Analisador`).
  O Gemini é a primeira implementação; outra IA entra sem mexer nas telas.

## 6. Bibliotecas

Versões conferidas no npm em 30/11/2026 e compatíveis entre si (dependências de pares checadas). Atualizado na construção: sem Motion (animações em CSS bastaram) e sem TanStack Table (lista simples).

| Parte | Biblioteca | Versão |
|---|---|---|
| Base | Vite + `@vitejs/plugin-react` | 8.4 / 6.3 |
| Interface | React + React Router | 19.3 / 8.5 |
| Linguagem | TypeScript (6.0: o typescript-eslint ainda não aceita a 7) | 6.0 |
| Estilo | Tailwind CSS (`@tailwindcss/vite`) | 4.3 |
| Ícones | Lucide React | 1.84 |
| IA | `@google/genai` | 3.6 |
| Leitura de PDF | `pdfjs-dist` | 6.5 |
| Banco local | Dexie | 4.4 |
| Validação e formato da IA | Zod (gera o JSON Schema enviado ao Gemini) | 4.6 |
| PDF da relação | `@react-pdf/renderer` | 4.9 |
| Fonte do PDF | `@fontsource/dm-sans` (estática) | 5.3 |
| Testes | Vitest + Playwright + axe-core | 5.1 / 1.65 / 4.14 |
| Publicação | Wrangler (Cloudflare) | 4.169 |

## 7. Análise com IA

**Modelo:** o melhor modelo **Flash grátis** que aparecer no AI Studio na criação da chave.
O nome do modelo fica em **Ajustes** [conferir: nome exato na hora da chave].

**Envio**

- PDF inteiro pelo Files API do Gemini (até 50 MB) para leitura de texto, quadros e cotas.
- Para a **caixa do desenho** (etapa 2), as páginas com desenho são renderizadas pelo
  pdfjs e enviadas como imagem. Assim as coordenadas batem com a imagem que o sistema recorta.
- Foto entra como arquivo de uma página só, redimensionada no navegador antes do envio.
- Um projeto pode ter vários arquivos. A origem de cada dado guarda o arquivo e a página.

**Etapas**

| # | Etapa | Quem faz | Saída |
|---|---|---|---|
| 1 | Mapa do projeto | IA | Tipo de cada página (planta, quadro, fachada, detalhe, memorial) |
| 2 | Inventário | IA | Código, ambiente, página e caixa do desenho (coordenadas 0–1000 [confirmado]) |
| 3 | Material | IA | Alumínio, outro, ou conferir, com trecho de origem |
| 4 | Extração | IA | Tipo, medidas, quantidade, vidro, acabamento, persiana, observações |
| 5 | Cruzamento | Código | Quadro × planta: divergência vira **conferir** |
| 6 | Estimativa | IA + código | IA propõe com base; código valida unidade, faixa e confiança (§8) |
| 7 | Suprema | Código | Regra da tabela + fonte (§9). **A IA não decide a Suprema** |
| 8 | Imagem | Código | Recorte da página pela caixa, ajustável à mão. Sem desenho no projeto: ilustração própria do tipo (SVG de traço), marcada **ilustrativa** |

- Toda resposta da IA chega em **formato fixo** (JSON Schema gerado do Zod) e é
  validada. Resposta fora do formato é refeita uma vez; se falhar de novo, o item
  vira **conferir** com o motivo.
- **Limite grátis:** fila com nova tentativa automática quando o Gemini responde
  "limite atingido" (HTTP 429). Se for o limite do dia, o progresso fica salvo e a
  tela avisa: "Limite diário do Gemini atingido. Continue amanhã."
- **Projeto grande:** as etapas 2 a 4 rodam em blocos de páginas para não estourar o limite.

## 8. Estimativa de medidas

Ordem de tentativa (para no primeiro nível com dado):

1. Cota escrita em outra página do projeto.
2. Escala da planta e cotas gerais do ambiente.
3. Proporção com esquadrias e paredes de medida conhecida.
4. Medida típica pelo tipo e ambiente (tabela editável em **Ajustes**).
5. Sem base: não estima, marca **conferir**.

| Confiança | Quando | Como aparece |
|---|---|---|
| Alta | Cota ou escala clara, com conferência cruzada | `≈ 1.200 × 1.000 mm` |
| Média | Escala ou proporção sem conferência cruzada | `≈ 1.200 × 1.000 mm` |
| Baixa | Só medida típica | **Faixa:** `1.200–1.500 × 1.000–1.200 mm` |

Toda estimativa mostra a **base** em uma frase ("proporção da fachada norte, pág. 4").

**Medidas típicas de partida** [conferir: validar com a Amancio]

| Tipo e ambiente | Faixa (L × A, mm) |
|---|---|
| Janela de quarto | 1.200–1.500 × 1.000–1.200 |
| Janela de sala | 1.500–2.500 × 1.200–1.400 |
| Basculante / maxim-ar de banheiro | 600–800 × 600–800 |
| Porta de giro interna | 700–900 × 2.100 |
| Porta de correr de sala ou varanda | 2.000–3.000 × 2.100–2.200 |

## 9. Linha Suprema

- Tabela de regras em **Ajustes**: tipologia, limite, **fonte**, **data**.
- Resultado: **atende**, **não atende** ou **avaliar**.
- Medida estimada: no máximo "atende (medida estimada, conferir)".
- Sem regra para o tipo ou sem medida: **avaliar**.
- A primeira versão vem com as referências da [pesquisa](../../pesquisa-tecnica.md#linha-suprema)
  marcadas como "fonte antiga" ou "não oficial". Com esse tipo de fonte, o sistema
  **só mostra avaliar** e cita a referência, sem afirmar nada.
- Quando o catálogo atual do fornecedor chegar, as regras são atualizadas e passam a afirmar.

## 10. Modelo de dados

Medidas guardadas e mostradas em **milímetros** (projeto em cm ou m é convertido e
o valor original fica no trecho de origem) [conferir: confirmar que o W.Vetro é lançado em mm].
Todo dado tem selo e origem.

```ts
type Status = "confirmado" | "estimado" | "conferir";

interface Origem {
  arquivoId: string;
  pagina: number;                               // começa em 1
  trecho?: string;                              // texto do projeto, como estava
  caixa?: [number, number, number, number];     // ymin, xmin, ymax, xmax, de 0 a 1000
}

interface Campo<T> {
  valor: T | null;                              // null = nada a afirmar
  status: Status;
  origem?: Origem;                              // obrigatório se "confirmado"
  base?: string;                                // obrigatório se "estimado"
  confianca?: "alta" | "media" | "baixa";
  faixa?: [T, T];                               // obrigatório se confiança baixa
  manual?: boolean;                             // true = editado pela pessoa na revisão
}

interface Medida {
  largura: number;                              // mm
  altura: number;                               // mm
  referencia: "vao" | "esquadria" | "nao_informado";
}

type Tipo = "janela" | "porta_giro" | "porta_correr" | "porta_janela"
          | "maxim_ar" | "basculante" | "fachada" | "outro";

interface Esquadria {
  id: string;
  projetoId: string;
  codigo: Campo<string>;
  ambiente: Campo<string>;
  tipo: Campo<Tipo>;
  modelo: Campo<string>;                        // "janela de correr 2 folhas"
  material: Campo<"aluminio" | "outro">;
  quantidade: Campo<number>;
  medida: Campo<Medida>;
  vidro: Campo<string>;
  acabamento: Campo<string>;
  persiana: Campo<"sim" | "nao">;               // valor null = não informado
  suprema: { resultado: "atende" | "nao_atende" | "avaliar"; regraId?: string; nota: string };
  imagem: { tipo: "projeto" | "ilustrativa"; origem?: Origem; recorte?: Blob };
  observacoesWVetro: string;
  incluido: boolean;                            // false = filtrado para fora da relação
  editadoPorPessoa: boolean;                    // true depois de qualquer edição manual
}

interface Projeto {
  id: string;
  cliente: string;
  numeroOrcamento: string;
  criadoEm: string;
  etapa: "enviado" | "analisando" | "revisao" | "concluido";
  arquivos: { id: string; nome: string; paginas: number }[];
}
```

Regras de consistência, testadas no código: `confirmado` sem `origem` é inválido
(exceto `manual: true`, quando a própria pessoa digitou o valor);
`estimado` sem `base` é inválido; confiança `baixa` sem `faixa` é inválido.

## 11. Telas e experiência

| Tela | Conteúdo |
|---|---|
| **Início** | Promessa: "Solte o projeto. Receba a relação." Área de arrastar arquivos. Projetos recentes. Foto real de obra ao fundo |
| **Novo** | Cliente, nº do orçamento, arquivos (miniaturas das páginas aparecem na hora) |
| **Análise** | Progresso por etapa, contagem de esquadrias achadas, pode sair e voltar |
| **Revisão** | Esquerda: página do projeto com o trecho destacado. Direita: lista de itens com selos. Filtros por tipo e selo, excluir categoria inteira, editar, adicionar, remover, ajustar recorte. Contador "N itens para conferir" |
| **Relação** | Prévia do PDF, **Baixar PDF**, **Imprimir** |
| **Ajustes** | Chave e modelo do Gemini, regras Suprema, medidas típicas, categorias excluídas por padrão, backup |

**Direção visual** [decisão]

- **Tema claro e tema escuro** (pedido do cliente). Abre no tema do sistema
  operacional; botão no topo troca e a escolha fica salva. O escuro reaproveita a
  paleta medida do site (fundo `#0A1013`, superfície `#10171B`, texto `#E7F1EF`).
  Cores da marca: verde `#18BC9C` (ação, destaque) e marinho `#001C51`.
  Tokens no CSS para os dois temas, nunca cor solta. Contraste AA nos dois.
- O **PDF da relação é sempre claro** (impressão), independente do tema da tela.
- **Logo** em SVG (traço do quadro da marca, vindo do site) no topo, no favicon, na
  tela inicial e no PDF; versão clara para o tema escuro.
- Fonte DM Sans (a mesma do site), números tabulares nas medidas.
- Ícones Lucide, traço fino. Selos com **ícone + texto**, não só cor.
- Fotos reais de obra da Amancio (do projeto do site) só na tela inicial.
- Animação suave: 200–500 ms, curva `[0.22, 1, 0.36, 1]`, desligada com `prefers-reduced-motion`.
- Responsivo de 320 a 1440+ px, sem rolagem horizontal. A revisão em tela pequena vira abas (Página | Itens).
- **Referências:** telas de revisão de leitura de documentos (Rossum, Docsumo:
  documento à esquerda, campos à direita com origem destacada) e Linear (lista
  densa, atalhos de teclado).
- Atalhos na revisão: `J`/`K` navegam, `E` edita, `X` exclui da relação.
- Construção da interface com a skill `impeccable` (shape → craft), conforme as regras do projeto.

## 12. Relação em PDF e impressão

- **A4 paisagem** [decisão], tabela com miniatura da esquadria, de 6 a 8 itens por página.
- **Capa-resumo:** logo, cliente, nº do orçamento, data, total por tipo, total de itens para conferir.
- **Colunas:** imagem · código · ambiente · tipo/modelo · qtd · medida (vão/esquadria) ·
  vidro · acabamento · persiana · Suprema · observações W.Vetro.
- Selos legíveis em preto e branco.
- Rodapé de toda página: "Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação."
- **Imprimir** abre o mesmo PDF e chama a impressão. Papel e arquivo ficam iguais.

## 13. W.Vetro

- Não há API nem importação pública [confirmado: site oficial, 30/11/2026]. Ver
  [pesquisa](../../pesquisa-tecnica.md#wvetro).
- A relação é feita para **lançamento manual**, agrupada por tipo e na ordem dos campos do W.Vetro.
- A ordem exata dos campos depende do print da tela [conferir]. Até lá, segue a ordem da §12.
- Se o suporte do W.Vetro confirmar importação, ela vira uma exportação extra.

## 14. Verificação

Nada é dado como pronto sem estas evidências:

| Verificação | Ferramenta |
|---|---|
| Lint, checagem de tipos, build | ESLint, `tsc`, Vite |
| Regras de selo, estimativa, Suprema, cruzamento | Vitest (testes unitários) |
| Fluxo completo com IA simulada | Playwright, com um projeto de exemplo criado para teste (sem dado de cliente) |
| Responsivo 320, 375, 768, 1024, 1440 | Playwright com capturas de tela |
| Console sem erros | Playwright |
| PDF gerado abre e tem todas as colunas | Teste automático + conferência visual |
| Qualidade da leitura real | Projetos reais da Amancio [conferir: aguardando arquivos] |

## 15. Estrutura de pastas

```
amanciosoftware/
├── src/
│   ├── app/            Rotas e telas (inicio, novo, analise, revisao, relacao, ajustes)
│   ├── components/     Peças de interface (Selo, CartaoItem, VisorPagina, Recorte...)
│   ├── lib/
│   │   ├── analise/    Interface Analisador, implementação Gemini, instruções, esquemas Zod
│   │   ├── pdf/        Renderização de páginas, miniaturas e recortes (pdfjs)
│   │   ├── regras/     Estimativa, Suprema, cruzamento, consistência de selos
│   │   ├── relacao/    Layout do PDF (@react-pdf)
│   │   └── db/         Banco local (Dexie) e backup
│   ├── data/           Tabelas iniciais (medidas típicas, regras Suprema, categorias)
│   └── styles/         Tokens de cor, fonte e animação
├── public/             Logo, ícone, fotos de fundo
├── tests/
│   ├── unit/           Vitest
│   ├── e2e/            Playwright
│   └── fixtures/       Projeto de exemplo (fictício)
└── docs/               Documentação
```

Todo arquivo de código começa com um comentário explicando o que ele faz, e as
funções públicas têm comentário de uso.

## 16. Decisões do cliente

| Decisão | Resposta |
|---|---|
| Nome | **Amancio Scan** |
| Custo | Zero. Nada pago |
| IA | Gemini, plano grátis, ciente do uso dos dados pelo Google |
| Repositório | GitHub privado `jotapecostaa/amanciosoftware` |
| Segurança | Simples, uso interno |
| Revisão humana | Obrigatória antes da relação |
| Selos confirmado/estimado/conferir e origem por página | Pedido do cliente |

## 17. Deixado para quem constrói

- Texto exato das instruções enviadas à IA (ajustado nos testes).
- Tamanho dos blocos de páginas por chamada (ajustado aos limites reais da chave).
- Detalhes visuais finos dentro da direção da §11.
- Formato do arquivo de backup.

## 18. Pendências que não bloqueiam o início

| Pendência | Sem ela, o sistema... |
|---|---|
| Chave do Gemini (grátis, criada no AI Studio) | Funciona tudo, menos a análise automática |
| Catálogo técnico atual da Suprema do fornecedor | Mostra só **avaliar** com as referências |
| Print da tela de lançamento do W.Vetro | Usa a ordem de colunas da §12 |
| 2 ou 3 projetos reais | É testado só com o projeto fictício; a qualidade real fica sem prova |
| Validação das medidas típicas | Usa a tabela de partida da §8 |
