/**
 * Ponta a ponta: Ajustes (chave do Gemini, regras da Suprema, backup).
 */
import { expect, test } from "@playwright/test";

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
