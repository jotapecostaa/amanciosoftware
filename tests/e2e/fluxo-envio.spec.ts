/**
 * Ponta a ponta: início → novo projeto → análise (IA simulada) → revisão.
 */
import { expect, test } from "@playwright/test";
import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";

const fixture = "tests/fixtures/projeto-ficticio.pdf";

/** PDF falso de 51 MB (acima do limite), criado em test-results. */
function arquivoGrande(): string {
  mkdirSync("test-results", { recursive: true });
  const caminho = "test-results/grande.pdf";
  const fd = openSync(caminho, "w");
  writeSync(fd, Buffer.from("%PDF-1.4\n"), 0, 9, 51 * 1024 * 1024);
  closeSync(fd);
  return caminho;
}

test("tela inicial sem projetos ensina como começar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Solte o projeto. Receba a relação." })).toBeVisible();
  await expect(page.getByText("Nenhum projeto ainda")).toBeVisible();
});

test("envia o projeto fictício, recusa o arquivo grande e chega na revisão com os itens", async ({ page }) => {
  await page.goto("/novo?simulado=1");
  await page.getByLabel("Cliente").fill("Cliente Teste");
  await page.getByLabel("Nº do orçamento").fill("2026-001");
  await page.locator("input[type=file]").setInputFiles([fixture, arquivoGrande()]);

  await expect(page.getByText("Arquivo acima de 50 MB")).toBeVisible();
  await expect(page.getByRole("img", { name: /projeto-ficticio\.pdf, página/ })).toHaveCount(3, { timeout: 15_000 });

  await page.getByRole("button", { name: "Analisar projeto" }).click();
  await page.waitForURL(/\/projeto\/.+\/revisao/, { timeout: 20_000 });

  // Confere pela tela de revisão: alumínio na relação; P02 (madeira) fora, mas visível.
  for (const codigo of ["J01", "J02", "P01"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^${codigo}\\b`) })).not.toContainText("Fora da relação");
  }
  await expect(page.getByRole("button", { name: /^P02/ })).toContainText("Fora da relação");
  await expect(page.getByText("3 na relação")).toBeVisible();
});

test("sem chave do Gemini, a análise explica e leva para Ajustes", async ({ page }) => {
  await page.goto("/novo");
  await page.getByLabel("Cliente").fill("Sem chave");
  await page.getByLabel("Nº do orçamento").fill("1");
  await page.locator("input[type=file]").setInputFiles(fixture);
  await expect(page.getByRole("img", { name: /página 3/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Analisar projeto" }).click();

  await expect(page.getByText("Falta a chave do Gemini")).toBeVisible();
  await page.getByRole("link", { name: "Cadastrar chave grátis" }).click();
  await expect(page).toHaveURL(/\/ajustes/);
});

test("nº do orçamento é opcional no começo e dá para pôr depois, na revisão", async ({ page }) => {
  await page.goto("/novo?simulado=1");
  await page.getByLabel("Cliente").fill("Sem número");
  await page.locator("input[type=file]").setInputFiles(fixture);
  await expect(page.getByRole("img", { name: /página 3/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Analisar projeto" }).click();
  await page.waitForURL(/\/revisao/, { timeout: 20_000 });

  await expect(page.getByText("Sem nº de orçamento")).toBeVisible();
  await page.getByRole("button", { name: "Pôr nº do orçamento" }).click();
  const dialogo = page.getByRole("dialog", { name: "Dados do projeto" });
  await dialogo.getByLabel("Nº do orçamento").fill("2026-777");
  await dialogo.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Orçamento 2026-777")).toBeVisible();
  await expect(page.getByRole("button", { name: "Editar dados" })).toBeVisible();
});

test("parar a análise no meio: fica pausada, e Continuar termina a leitura", async ({ page }) => {
  await page.goto("/novo?simulado=1");
  await page.getByLabel("Cliente").fill("Parar no meio");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/projeto-ficticio.pdf");
  await expect(page.getByRole("img", { name: /página 3/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Analisar projeto" }).click();
  await page.getByRole("button", { name: "Parar análise" }).click();
  await expect(page.getByRole("heading", { name: "Análise pausada" })).toBeVisible();
  await expect(page.getByText("Você parou a leitura.")).toBeVisible();
  await page.getByRole("button", { name: "Continuar análise" }).click();
  await page.waitForURL(/\/revisao/, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^J01/ })).toBeVisible();
});
