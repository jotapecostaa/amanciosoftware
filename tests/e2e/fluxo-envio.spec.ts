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

  const id = page.url().split("/projeto/")[1]!.split("/")[0]!;
  const itens = await page.evaluate(async (projetoId) => {
    const caminho = "/src/lib/db/repositorio.ts";
    const repo = (await import(caminho)) as typeof import("../../src/lib/db/repositorio");
    return (await repo.listarItens(projetoId)).map((e) => ({ codigo: e.codigo.valor, incluido: e.incluido }));
  }, id);
  expect(itens.filter((e) => e.incluido).map((e) => e.codigo).sort()).toEqual(["J01", "J02", "P01"]);
  // P02 é de madeira: fica fora da relação, mas não some
  expect(itens.find((e) => e.codigo === "P02")?.incluido).toBe(false);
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
