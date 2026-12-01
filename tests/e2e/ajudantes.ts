/**
 * Ajudantes dos testes ponta a ponta.
 */
import { expect, type Page } from "@playwright/test";

/** Cria um projeto com o PDF fictício, analisa em modo demonstração e para na revisão. */
export async function criarProjetoDemonstracao(page: Page, cliente = "Cliente Teste"): Promise<string> {
  await page.goto("/novo?simulado=1");
  await page.getByLabel("Cliente").fill(cliente);
  await page.getByLabel("Nº do orçamento").fill("2026-001");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/projeto-ficticio.pdf");
  await expect(page.getByRole("img", { name: /página 3/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Analisar projeto" }).click();
  await page.waitForURL(/\/revisao/, { timeout: 20_000 });
  return page.url().split("/projeto/")[1]!.split("/")[0]!;
}
