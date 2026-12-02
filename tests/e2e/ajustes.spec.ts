/**
 * Ponta a ponta: Ajustes (chave do Gemini, regras da Suprema, backup).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("salva a chave do Gemini (campo mascarado) e ela continua depois de recarregar", async ({ page }) => {
  await page.goto("/ajustes");
  const chave = page.getByLabel("Chave do Gemini");
  await expect(chave).toHaveAttribute("type", "password");
  await chave.fill("AIza-teste-123");
  await page.getByRole("button", { name: "Só salvar" }).click();
  await expect(page.getByText("Chave salva neste computador")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Chave do Gemini")).toHaveValue("AIza-teste-123");
});

test("adiciona uma regra da linha Suprema com fonte", async ({ page }) => {
  await page.goto("/ajustes");
  await expect(page.getByRole("button", { name: "Adicionar regra" })).toBeVisible();
  const antes = await page.getByRole("group", { name: /^Regra / }).count();
  expect(antes).toBeGreaterThan(0); // regras de fábrica
  await page.getByRole("button", { name: "Adicionar regra" }).click();
  await expect(page.getByRole("group", { name: /^Regra / })).toHaveCount(antes + 1);
  const nova = page.getByRole("group", { name: /^Regra / }).last();
  await nova.getByLabel("Descrição").fill("Janela correr — catálogo do fornecedor");
  await nova.getByLabel("Fonte", { exact: true }).fill("Catálogo técnico 2026");
  await nova.getByLabel("Fonte", { exact: true }).blur();
  // Salva ao sair do campo (gravação assíncrona): espera chegar ao banco antes de recarregar.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((ok) => {
            const abrir = indexedDB.open("amancio-scan");
            abrir.onsuccess = () => {
              const pedido = abrir.result.transaction("ajustes").objectStore("ajustes").get("regras.suprema.v2");
              pedido.onsuccess = () => ok(JSON.stringify(pedido.result?.valor ?? null));
            };
          }),
      ),
    )
    .toContain("Catálogo técnico 2026");
  await page.reload();
  await expect(page.getByRole("group", { name: /^Regra / })).toHaveCount(antes + 1);
  await expect(page.getByRole("group", { name: /^Regra / }).last().getByLabel("Fonte", { exact: true })).toHaveValue("Catálogo técnico 2026");
});

test("modelo do Gemini vem numa lista de modelos grátis, com o recomendado primeiro", async ({ page }) => {
  await page.goto("/ajustes");
  const modelo = page.getByLabel("Modelo");
  await expect(modelo).toHaveValue("gemini-3.8-flash");
  await expect(modelo.locator("option")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Testar e salvar" })).toBeDisabled(); // sem chave
});

test("pressão de ensaio da Suprema fica salva", async ({ page }) => {
  await page.goto("/ajustes");
  await page.getByLabel("Pressão de ensaio da obra").selectOption("120");
  await page.reload();
  await expect(page.getByLabel("Pressão de ensaio da obra")).toHaveValue("120");
});

test("exporta o backup em arquivo", async ({ page }) => {
  await page.goto("/ajustes");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^amancio-scan-backup-\d{4}-\d{2}-\d{2}\.json$/);
});

test("backup: exporta sem a imagem das páginas e, ao importar, as páginas são refeitas do PDF", async ({ page }) => {
  test.setTimeout(90_000); // cria o projeto, exporta, importa e refaz as páginas
  const id = await criarProjetoDemonstracao(page);
  await page.goto("/ajustes");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
  const caminho = await download.path();
  const { readFileSync } = await import("node:fs");
  const backup = JSON.parse(readFileSync(caminho, "utf-8"));
  expect(backup.versao).toBe(2);
  expect(backup.tabelas.paginas).toHaveLength(3);
  expect(backup.tabelas.paginas.every((p: { imagem?: unknown }) => p.imagem === undefined)).toBe(true);

  await page.getByLabel("Arquivo de backup").setInputFiles(caminho);
  await page.getByRole("button", { name: "Substituir dados" }).click();
  await expect(page.getByText("Backup importado: 1 projeto(s).")).toBeVisible({ timeout: 60_000 });

  await page.goto(`/projeto/${id}/analise?simulado=1`);
  await page.waitForURL(/\/revisao/);
  const pagina = page.getByRole("img", { name: "projeto-ficticio.pdf, página 1" });
  await expect(pagina).toBeVisible();
  expect(await pagina.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(1000); // refeita com a largura de sempre
});


test("chave do Groq para o Deca: chave recusada explica; chave boa salva e continua depois de recarregar", async ({ page }) => {
  let status = 401;
  // Groq simulado: o teste não fala com o serviço de verdade.
  await page.route("https://api.groq.com/**", (r) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(status === 200 ? { data: [] } : { error: { message: "Invalid API Key" } }) }));
  await page.goto("/ajustes");
  const campo = page.getByLabel("Chave do Groq (opcional)");
  await expect(campo).toHaveAttribute("type", "password");
  await campo.fill("gsk_errada");
  await page.getByRole("button", { name: "Conectar Groq" }).click();
  await expect(page.getByText("O Groq recusou a chave.")).toBeVisible();

  status = 200;
  await campo.fill("gsk_boa");
  await page.getByRole("button", { name: "Conectar Groq" }).click();
  await expect(page.getByText("O Deca passa a responder pelo Groq")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Chave do Groq (opcional)")).toHaveValue("gsk_boa");
});
