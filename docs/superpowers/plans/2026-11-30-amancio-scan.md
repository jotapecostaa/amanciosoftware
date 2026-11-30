# Amancio Scan — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web que lê projetos (PDF/foto) com Gemini grátis e gera a relação de esquadrias de alumínio revisada, em PDF, para lançar no W.Vetro.

**Architecture:** SPA estática (Vite + React) que roda tudo no navegador: pdfjs renderiza páginas, um `Analisador` (Gemini) extrai itens em JSON validado por Zod, regras puras em TypeScript decidem estimativa/Suprema/cruzamento, Dexie guarda tudo no IndexedDB, `@react-pdf/renderer` gera a relação.

**Tech Stack:** Vite 8.4 · React 19.3 · React Router 8.5 · TypeScript 7.0 · Tailwind 4.3 · Motion 14.14 · Lucide 1.84 · @google/genai 3.6 · pdfjs-dist 6.5 · Dexie 4.4 · Zod 4.6 · TanStack Table 9.3 · @react-pdf/renderer 4.9 · Vitest 5.1 · Playwright 1.65.

**Spec:** [docs/superpowers/specs/2026-11-30-amancio-scan-design.md](../specs/2026-11-30-amancio-scan-design.md)

## Global Constraints

- Custo zero: nenhuma dependência ou serviço pago.
- Interface em português do Brasil. Pouco texto, alto impacto.
- Medidas em **mm** internamente e na tela.
- Selo em todo dado: `confirmado` exige `origem`; `estimado` exige `base`; confiança `baixa` exige `faixa`.
- A Suprema é decidida por regra no código, nunca pela IA. Regra de fonte não confiável → só `avaliar`.
- Tema claro e escuro por tokens CSS (`data-theme` em `<html>`, padrão = sistema). Nunca cor solta.
- Cores: verde `#18BC9C`, marinho `#001C51`; escuro: fundo `#0A1013`, superfície `#10171B`, superfície 2 `#161F24`, texto `#E7F1EF`, texto suave `#98A8AA`. Contraste AA.
- Fonte DM Sans (via `@fontsource-variable/dm-sans`), números tabulares em medidas.
- Animação 200–500 ms, `cubic-bezier(0.22, 1, 0.36, 1)`, desligada com `prefers-reduced-motion`.
- Responsivo 320, 375, 768, 1024, 1440, sem rolagem horizontal.
- Selos com ícone + texto. PDF da relação sempre claro.
- Todo arquivo de código começa com comentário do que faz; funções públicas comentadas.
- `localStorage` sempre dentro de `try/catch`.
- Chave do Gemini só no IndexedDB do usuário; nunca no código ou no repositório.
- UI construída com a skill `impeccable` (shape → craft); polimento com `make-interfaces-feel-better`.
- Pronto só com `npm run check` (lint + typecheck + test + build) verde e Playwright verde.

## Review Focus

1. **PDF escaneado (só imagem, sem texto)** — deve renderizar miniaturas e seguir para a análise normalmente. Teste em Task 5.
2. **Limite diário do Gemini no meio da análise** — progresso e itens já extraídos ficam salvos; tela avisa e permite continuar depois. Teste em Task 6.
3. **IA devolve JSON fora do formato ou campo sem selo coerente** — 1 nova tentativa; depois o item vira `conferir` com motivo, sem quebrar a lista. Teste em Task 6.
4. **Arquivo acima de 50 MB ou formato não suportado** — bloqueado no envio com mensagem clara, sem travar os outros arquivos. Teste em Task 8.
5. **Medidas em formatos brasileiros misturados** (`1,20 x 1,00`, `120x100`, `1.200 x 1.000 mm`, `1,20m`) — convertidas certo para mm; texto ambíguo vira `conferir`. Teste em Task 3.

---

### Task 1: Base do projeto, marca e temas

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `index.html`, `playwright.config.ts`, `vitest.config.ts`
- Create: `src/main.tsx`, `src/app/rotas.tsx`, `src/app/Layout.tsx`, `src/styles/tokens.css`, `src/styles/global.css`
- Create: `src/components/marca/Logo.tsx`, `src/components/tema/AlternarTema.tsx`, `src/lib/tema.ts`
- Create: `public/favicon.svg`, `public/fotos/` (4 fotos do site, AVIF + WebP 1000/1600)
- Test: `tests/unit/tema.test.ts`, `tests/e2e/base.spec.ts`

**Interfaces:**
- Produces: `type Tema = "claro" | "escuro" | "sistema"`; `lerTema(): Tema`; `aplicarTema(t: Tema): void` (põe `data-theme` = `claro|escuro` em `<html>`); `<Logo tom?: "auto" | "claro" | "escuro" />`; `<MarcaLogo />` (só o quadro); rotas `/`, `/novo`, `/projeto/:id/analise`, `/projeto/:id/revisao`, `/projeto/:id/relacao`, `/ajustes`; `npm run check`.

- [ ] **Step 1:** Criar projeto Vite React TS, instalar as libs do Tech Stack nas versões fixadas + `@fontsource-variable/dm-sans`, `fake-indexeddb` (dev). Scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `e2e`, `check`.
- [ ] **Step 2: Teste falhando** `tests/unit/tema.test.ts`:
  - `aplicarTema("escuro")` → `document.documentElement.dataset.theme === "escuro"`
  - `aplicarTema("sistema")` com `matchMedia('(prefers-color-scheme: dark)')` = true → `"escuro"`
  - `lerTema()` com `localStorage` lançando erro → `"sistema"`
- [ ] **Step 3:** Implementar `src/lib/tema.ts`; tokens dos dois temas em `tokens.css` (`@theme` Tailwind 4, variáveis trocadas por `[data-theme=escuro]`); script inline em `index.html` aplica o tema antes do primeiro paint (sem piscar).
- [ ] **Step 4:** `Logo.tsx`: portar `MarcaLogo` do site (`amancio-site/src/components/Logo.tsx`) + texto "Amancio" / "ESQUADRIAS" + selo "Scan" em verde; `currentColor` para seguir o tema. `favicon.svg` = quadro da marca.
- [ ] **Step 5:** Copiar fotos do site (`amancio-site/public/fotos/<hash>-{1000,1600}.{avif,webp}` de `site/hero`, `site/montagem`, `site/instalacao`, `obras/casa-de-campo/01`, hashes em `amancio-site/src/data/fotos.generated.json`) para `public/fotos/<nome>-<w>.<ext>`.
- [ ] **Step 6:** Layout com topo (logo, navegação, `AlternarTema`), rotas com telas vazias tituladas.
- [ ] **Step 7: Teste e2e** `tests/e2e/base.spec.ts`: abre `/`, logo visível, sem erro no console, clicar no botão de tema troca `data-theme`, recarregar mantém, sem rolagem horizontal em 320 e 1440.
- [ ] **Step 8:** `npm run check` e `npm run e2e` verdes. Commit `feat: base do projeto, marca e temas`.

### Task 2: Domínio — tipos, esquemas e consistência dos selos

**Files:**
- Create: `src/lib/dominio/tipos.ts`, `src/lib/dominio/esquemas.ts`, `src/lib/dominio/consistencia.ts`
- Test: `tests/unit/consistencia.test.ts`

**Interfaces:**
- Produces: tipos da spec §10 (`Status`, `Origem`, `Campo<T>` com `manual?: boolean` a mais, `Medida`, `Tipo`, `Esquadria`, `Projeto`); `ROTULO_TIPO: Record<Tipo, string>`; Zod `esquadriaIaSchema` (formato que a IA devolve, sem `id/projetoId/incluido/editadoPorPessoa/imagem.recorte`) e `type EsquadriaIa = z.infer<typeof esquadriaIaSchema>`; `validarCampo<T>(c: Campo<T>): Campo<T>` (rebaixa para `conferir` com `base` = motivo quando incoerente); `normalizarEsquadria(e: EsquadriaIa, projetoId: string): Esquadria` (gera `id`, aplica `validarCampo` em todos os campos, `incluido = true`).

- [ ] **Step 1: Teste falhando**:
  - `confirmado` sem `origem` → vira `conferir`, `base` contém "sem origem"
  - `confirmado` sem `origem` mas `manual: true` → continua `confirmado` (edição da pessoa)
  - `estimado` sem `base` → `conferir`
  - `estimado` + confiança `baixa` sem `faixa` → `conferir`
  - campo coerente → igual ao original
  - `z.toJSONSchema(esquadriaIaSchema)` gera objeto com `required` incluindo `codigo`, `medida`, `material`
- [ ] **Step 2:** Rodar, ver falhar. **Step 3:** Implementar. **Step 4:** Rodar, ver passar.
- [ ] **Step 5:** Commit `feat: domínio e consistência dos selos`.

### Task 3: Regras — unidades, estimativa, Suprema, cruzamento

**Files:**
- Create: `src/lib/regras/unidades.ts`, `src/lib/regras/estimativa.ts`, `src/lib/regras/suprema.ts`, `src/lib/regras/cruzamento.ts`
- Create: `src/data/medidasTipicas.ts`, `src/data/regrasSuprema.ts`, `src/data/categorias.ts`
- Test: `tests/unit/unidades.test.ts`, `tests/unit/estimativa.test.ts`, `tests/unit/suprema.test.ts`, `tests/unit/cruzamento.test.ts`

**Interfaces:**
- Consumes: tipos da Task 2.
- Produces:
  - `lerMedida(texto: string): { largura: number; altura: number } | null` (mm)
  - `interface MedidaTipica { tipo: Tipo; ambiente?: string; largura: [number, number]; altura: [number, number] }`; `medidaTipica(tipo: Tipo, ambiente: string | null, tabela: MedidaTipica[]): MedidaTipica | null`
  - `interface RegraSuprema { id: string; tipo: Tipo; descricao: string; larguraMax?: number; alturaMax?: number; fonte: string; data: string; confiavel: boolean }`; `avaliarSuprema(e: Esquadria, regras: RegraSuprema[]): Esquadria["suprema"]`
  - `cruzar(itens: Esquadria[]): Esquadria[]`
  - `CATEGORIAS_PADRAO_EXCLUIDAS: Tipo[]` = `[]` (usuário escolhe em Ajustes)

- [ ] **Step 1: Testes falhando** `unidades.test.ts`:
  - `"1,20 x 1,00"` → `{1200, 1000}`; `"120x100"` → `{1200, 1000}`; `"1.200 x 1.000 mm"` → `{1200, 1000}`; `"1,20m x 2,10m"` → `{1200, 2100}`; `"120 x 210 cm"` → `{1200, 2100}`; `"abc"` → `null`
  - sem unidade: valor < 10 → m; < 400 → cm; senão mm
- [ ] **Step 2: Testes falhando** `suprema.test.ts`:
  - sem medida → `avaliar`
  - sem regra para o tipo → `avaliar`, nota "sem regra cadastrada"
  - regra `confiavel: false` → `avaliar`, nota cita `fonte` e o limite
  - regra confiável, altura 1700 ≤ 1750 → `atende`, `regraId` preenchido
  - regra confiável, altura 1800 > 1750 → `nao_atende`, nota com o excesso em mm
  - medida `estimado` dentro do limite → `atende`, nota contém "medida estimada, conferir"
- [ ] **Step 3: Testes falhando** `estimativa.test.ts`: `medidaTipica("janela", "Quarto 1", tabela)` acha "quarto" sem acento/caixa; tipo sem linha → `null`.
- [ ] **Step 4: Testes falhando** `cruzamento.test.ts`: dois itens com mesmo `codigo.valor` e medidas diferentes → os dois ficam com `medida.status = "conferir"` e `base` "código repetido com medidas diferentes (págs. X e Y)"; mesmo código e medida igual → inalterados.
- [ ] **Step 5:** Implementar. `regrasSuprema.ts` com as linhas da `docs/pesquisa-tecnica.md` (blog: `confiavel: false`; Alcoa 2004: `confiavel: false`, fonte "Alcoa GMPE 009, 2004 — catálogo antigo"). `medidasTipicas.ts` com a tabela da spec §8.
- [ ] **Step 6:** Testes verdes. Commit `feat: regras de unidades, estimativa, Suprema e cruzamento`.

### Task 4: Banco local e backup

**Files:**
- Create: `src/lib/db/banco.ts`, `src/lib/db/repositorio.ts`, `src/lib/db/backup.ts`, `src/lib/db/useConsulta.ts`
- Test: `tests/unit/repositorio.test.ts`, `tests/unit/backup.test.ts`

**Interfaces:**
- Produces:
  - `class BancoScan extends Dexie` — tabelas `projetos` (`id, criadoEm`), `arquivos` (`id, projetoId`; `{id, projetoId, nome, mime, blob, paginas}`), `paginas` (`id, arquivoId`; `{id, arquivoId, numero, imagem: Blob, largura, altura}`), `itens` (`id, projetoId`), `ajustes` (`chave`), `progresso` (`projetoId`; `{projetoId, etapa, concluido, total, pendente: string[]}`)
  - `criarProjeto(d: {cliente, numeroOrcamento}): Promise<Projeto>`; `listarProjetos(): Promise<Projeto[]>` (mais recente primeiro); `excluirProjeto(id)`; `salvarArquivo`, `salvarPaginas`, `listarPaginas(projetoId)`; `salvarItens(projetoId, itens)`; `atualizarItem(id, parcial: Partial<Esquadria>)` (marca `editadoPorPessoa = true`); `removerItem(id)`; `lerAjuste<T>(chave, padrao: T)`; `gravarAjuste(chave, valor)`
  - `exportarBackup(): Promise<Blob>` (JSON; blobs em base64); `importarBackup(b: Blob): Promise<{projetos: number}>`
  - `useConsulta<T>(fn: () => Promise<T>, deps): T | undefined` (via `liveQuery`)

- [ ] **Step 1: Testes falhando** (com `fake-indexeddb/auto`): criar 2 projetos → `listarProjetos` ordena por data desc; `atualizarItem` muda campo e marca `editadoPorPessoa`; `excluirProjeto` apaga arquivos, páginas e itens; backup → limpar banco → importar → mesmos projetos, itens e bytes da imagem.
- [ ] **Step 2:** Implementar. **Step 3:** Verdes. Commit `feat: banco local e backup`.

### Task 5: PDF — páginas, miniaturas e recortes

**Files:**
- Create: `src/lib/pdf/renderizar.ts`, `src/lib/pdf/recortar.ts`, `src/lib/pdf/imagem.ts`
- Create: `tests/fixtures/projeto-ficticio.pdf` (gerado por `scripts/gerar-fixture.mjs`: 3 páginas — planta com J01/J02/P01 e cotas, quadro de esquadrias, página só imagem)
- Test: `tests/unit/recortar.test.ts`, `tests/e2e/pdf.spec.ts`

**Interfaces:**
- Produces:
  - `renderizarPaginas(arquivo: Blob, escala?: number): AsyncGenerator<{ numero: number; imagem: Blob; largura: number; altura: number }>` (worker do pdfjs via `?url` do Vite; padrão escala para ~1600 px de largura, WebP)
  - `imagemDeFoto(arquivo: Blob, larguraMax = 2000): Promise<{ imagem: Blob; largura: number; altura: number }>`
  - `caixaParaPixels(caixa: [number, number, number, number], largura: number, altura: number): { x: number; y: number; w: number; h: number }` (entrada 0–1000 `ymin,xmin,ymax,xmax`, com margem de 3%, limitada à imagem)
  - `recortar(imagem: Blob, caixa: [number, number, number, number]): Promise<Blob>`

- [ ] **Step 1: Teste falhando** `recortar.test.ts`: `caixaParaPixels([100, 200, 500, 600], 1000, 2000)` → `{x≈188, y≈170, w≈424, h≈860}` (com margem); caixa fora da imagem é limitada a `[0, largura]`.
- [ ] **Step 2: Teste falhando** `pdf.spec.ts`: na tela de teste `/novo`, enviar a fixture → 3 miniaturas, incluindo a página só imagem.
- [ ] **Step 3:** Implementar e gerar fixture. **Step 4:** Verdes. Commit `feat: leitura de PDF e recortes`.

### Task 6: Análise — Analisador, Gemini, fila e simulado

**Files:**
- Create: `src/lib/analise/analisador.ts`, `src/lib/analise/gemini.ts`, `src/lib/analise/instrucoes.ts`, `src/lib/analise/fila.ts`, `src/lib/analise/simulado.ts`, `src/lib/analise/executar.ts`
- Test: `tests/unit/fila.test.ts`, `tests/unit/executar.test.ts`

**Interfaces:**
- Consumes: `esquadriaIaSchema`, `normalizarEsquadria` (Task 2); `cruzar`, `avaliarSuprema` (Task 3); repositório (Task 4); `recortar` (Task 5).
- Produces:
  - `type EtapaAnalise = "mapa" | "inventario" | "extracao" | "regras" | "imagens"`
  - `interface Progresso { etapa: EtapaAnalise; concluido: number; total: number; mensagem: string }`
  - `interface EntradaAnalise { arquivos: { id: string; nome: string; mime: string; blob: Blob }[]; paginas: { arquivoId: string; numero: number; imagem: Blob }[] }`
  - `interface Analisador { analisar(e: EntradaAnalise, aoProgresso: (p: Progresso) => void, sinal?: AbortSignal): Promise<{ itens: EsquadriaIa[]; avisos: string[] }> }`
  - `criarAnalisadorGemini(cfg: { chave: string; modelo: string }): Analisador`; `criarAnalisadorSimulado(itens: EsquadriaIa[], opcoes?: { falharComLimiteDiarioApos?: number }): Analisador`
  - `class LimiteDiarioError extends Error`; `comNovaTentativa<T>(fn: () => Promise<T>, o?: { tentativas?: number; esperaBaseMs?: number }): Promise<T>` (429 por minuto → espera exponencial; 429 diário → `LimiteDiarioError`)
  - `executarAnalise(projetoId: string, analisador: Analisador, aoProgresso): Promise<"concluido" | "limite_diario">` — normaliza, cruza, aplica Suprema com regras dos ajustes, recorta imagens, salva itens e progresso a cada bloco.

- [ ] **Step 1: Ler a documentação atual do `@google/genai` 3.6** (context7 ou firecrawl): upload no Files API, `responseSchema`/JSON Schema, como o erro 429 informa cota diária vs por minuto. Registrar o achado em comentário no topo de `gemini.ts`.
- [ ] **Step 2: Testes falhando** `fila.test.ts`: 2× 429 por minuto e depois sucesso → resolve; 429 diário → rejeita `LimiteDiarioError` sem novas tentativas.
- [ ] **Step 3: Testes falhando** `executar.test.ts` (com simulado + fake-indexeddb):
  - 3 itens válidos → 3 itens salvos, `suprema` preenchida, `incluido = true`
  - item com `medida.status = "confirmado"` sem origem → salvo como `conferir`
  - resposta inválida 2 vezes → item de aviso salvo como `conferir` com motivo, demais itens intactos
  - `falharComLimiteDiarioApos: 1` → retorna `"limite_diario"`, itens do 1º bloco salvos; nova execução continua do bloco pendente
- [ ] **Step 4:** Implementar. `instrucoes.ts`: texto das etapas mapa/inventário/extração com as regras da spec §7–§8 (só alumínio; dúvida = conferir; nunca afirmar medida sem cota; dizer vão ou esquadria; persiana null quando não informado; origem com página e trecho literal; estimativa com base, confiança, faixa). Inventário manda imagens das páginas para obter `caixa`.
- [ ] **Step 5:** Verdes. Commit `feat: análise com Gemini, fila e simulado`.

### Task 7: Componentes de interface (design)

**Files:**
- Create: `src/components/ui/Botao.tsx`, `Campo.tsx`, `Dialogo.tsx`, `Chip.tsx`, `Vazio.tsx`, `src/components/Selo.tsx`, `src/components/ilustracoes/IlustracaoTipo.tsx`
- Test: `tests/unit/selo.test.tsx`

**Interfaces:**
- Produces: `<Selo status confianca? />` (ícone + texto: "Confirmado", "Estimado · baixa", "Conferir"); `<IlustracaoTipo tipo: Tipo />` (SVG de traço por tipo, `role="img"`, rótulo "Ilustrativa"); `Botao` variantes `primario | secundario | fantasma`, tamanhos com alvo ≥ 44 px.

- [ ] **Step 1:** Invocar skill `impeccable` (shape) com spec §11 para fixar escala, espaçamento, raios, sombras, estados nos dois temas.
- [ ] **Step 2: Teste falhando** `selo.test.tsx`: cada status renderiza texto e ícone; `estimado` + `baixa` mostra "baixa".
- [ ] **Step 3:** Implementar (craft). 8 ilustrações: janela, porta_giro, porta_correr, porta_janela, maxim_ar, basculante, fachada, outro.
- [ ] **Step 4:** Verde + `npm run check`. Commit `feat: componentes de interface e ilustrações`.

### Task 8: Telas Início, Novo e Análise

**Files:**
- Create: `src/app/inicio/Inicio.tsx`, `src/app/novo/Novo.tsx`, `src/app/novo/validarArquivo.ts`, `src/app/analise/Analise.tsx`
- Test: `tests/unit/validarArquivo.test.ts`, `tests/e2e/fluxo-envio.spec.ts`

**Interfaces:**
- Consumes: repositório, `renderizarPaginas`, `imagemDeFoto`, `executarAnalise`, `criarAnalisadorGemini`/`criarAnalisadorSimulado` (simulado quando `?simulado=1` ou em e2e).
- Produces: `validarArquivo(f: File): { ok: true } | { ok: false; motivo: string }` — aceita PDF, JPEG, PNG, WebP, HEIC; recusa > 50 MB ("Arquivo acima de 50 MB, limite do Gemini").

- [ ] **Step 1: Testes falhando** `validarArquivo.test.ts`: PDF 10 MB ok; PDF 51 MB recusado com motivo; `.dwg` recusado.
- [ ] **Step 2:** Implementar com `impeccable` craft. **Início:** hero com foto `site/hero` + véu nos dois temas, promessa "Solte o projeto. Receba a relação.", um CTA, área de soltar, projetos recentes. **Novo:** cliente, nº do orçamento, arquivos com miniaturas e erro por arquivo. **Análise:** etapas com progresso animado, contagem de itens, aviso de limite diário com botão "Continuar", sem chave → link para Ajustes.
- [ ] **Step 3: e2e** `fluxo-envio.spec.ts` (simulado): criar projeto com fixture + 1 arquivo de 51 MB falso → falso recusado, fixture aceita; análise chega na revisão com 3 itens.
- [ ] **Step 4:** Verdes. Commit `feat: telas de início, envio e análise`.

### Task 9: Tela de Revisão

**Files:**
- Create: `src/app/revisao/Revisao.tsx`, `ListaItens.tsx`, `EditorItem.tsx`, `VisorPagina.tsx`, `AjusteRecorte.tsx`, `Filtros.tsx`, `src/app/revisao/filtrar.ts`
- Test: `tests/unit/filtrar.test.ts`, `tests/e2e/revisao.spec.ts`

**Interfaces:**
- Produces: `interface FiltroRevisao { tipos: Tipo[]; status: Status[]; busca: string }`; `filtrarItens(itens: Esquadria[], f: FiltroRevisao): Esquadria[]`; `contarParaConferir(itens): number` (itens incluídos com qualquer campo `conferir` ou `estimado`).

- [ ] **Step 1: Testes falhando** `filtrar.test.ts`: filtro por tipo; por status olha qualquer campo; busca por código/ambiente sem acento; `contarParaConferir` ignora excluídos.
- [ ] **Step 2:** Implementar (`impeccable` craft). Desktop: visor da página à esquerda com a `caixa` destacada; lista TanStack à direita. Mobile: abas "Página | Itens". Excluir categoria inteira (marca `incluido=false`), editar qualquer campo (edição manual vira `confirmado` com `manual: true`, mostrado como "Editado"), adicionar item manual, remover, ajustar recorte. Atalhos `J/K/E/X`. Contador "N itens para conferir".
- [ ] **Step 3: e2e** `revisao.spec.ts`: editar medida de J01 → selo muda; excluir categoria "porta_giro" → some da contagem; atalho `J` move seleção; 375 px sem rolagem horizontal.
- [ ] **Step 4:** Verdes. Commit `feat: tela de revisão`.

### Task 10: Relação em PDF e impressão

**Files:**
- Create: `src/lib/relacao/RelacaoPdf.tsx`, `src/lib/relacao/gerar.ts`, `src/lib/relacao/imprimir.ts`, `src/app/relacao/Relacao.tsx`
- Test: `tests/unit/relacao.test.ts`, `tests/e2e/relacao.spec.ts`

**Interfaces:**
- Produces: `gerarRelacaoPdf(projeto: Projeto, itens: Esquadria[]): Promise<Blob>` (só `incluido`, agrupado por tipo, ordenado por código); `imprimirPdf(pdf: Blob): void` (iframe oculto + `print()`); nome do arquivo `relacao-<numeroOrcamento>-<cliente-slug>.pdf`.

- [ ] **Step 1: Teste falhando** `relacao.test.ts`: PDF gerado com 3 itens tem texto de cada código, "Cliente", nº do orçamento e o rodapé exato "Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação." (extrair texto com pdfjs); item excluído não aparece.
- [ ] **Step 2:** Implementar layout da spec §12 (A4 paisagem, capa-resumo, colunas, selos legíveis em P&B, logo, sempre claro, DM Sans registrada no react-pdf).
- [ ] **Step 3: e2e** `relacao.spec.ts`: botão Baixar gera download `.pdf`; botão Imprimir chama `print` (stub).
- [ ] **Step 4:** Verdes. Commit `feat: relação em PDF e impressão`.

### Task 11: Ajustes

**Files:**
- Create: `src/app/ajustes/Ajustes.tsx`, `EditorRegras.tsx`, `EditorMedidas.tsx`
- Test: `tests/e2e/ajustes.spec.ts`

**Interfaces:**
- Consumes: `lerAjuste/gravarAjuste` com chaves `gemini.chave`, `gemini.modelo`, `regras.suprema`, `regras.medidas`, `categorias.excluidas`; `exportarBackup/importarBackup`.

- [ ] **Step 1:** Implementar: chave (campo senha + botão "Testar chave"), modelo, link "Criar chave grátis" (aistudio.google.com), aviso curto do uso de dados no plano grátis; tabelas editáveis de regras Suprema (com fonte, data, confiável) e medidas típicas; categorias excluídas por padrão; backup exportar/importar.
- [ ] **Step 2: e2e** `ajustes.spec.ts`: salvar chave → recarregar → campo preenchido (mascarado); adicionar regra Suprema → aparece na lista; exportar backup baixa arquivo.
- [ ] **Step 3:** Verdes. Commit `feat: tela de ajustes`.

### Task 12: Polimento, verificação final e documentação

**Files:**
- Modify: telas (polimento), `README.md`
- Test: `tests/e2e/responsivo.spec.ts`

- [ ] **Step 1:** Skill `make-interfaces-feel-better` nas telas; animações conferidas com `prefers-reduced-motion`.
- [ ] **Step 2: e2e** `responsivo.spec.ts`: todas as rotas em 320/375/768/1024/1440 × claro/escuro → sem rolagem horizontal, sem erro no console; capturas salvas em `tests/e2e/capturas/` (ignoradas no git).
- [ ] **Step 3:** Skill `check-fix-accessibility` (contraste AA nos dois temas, foco visível, rótulos).
- [ ] **Step 4:** README: como rodar, como criar a chave grátis, como publicar no Cloudflare Pages (passo a passo, sem publicar sem confirmação), estrutura real de pastas.
- [ ] **Step 5:** `npm run check` + `npm run e2e` verdes. Commit `docs: README e polimento final`. Push.
