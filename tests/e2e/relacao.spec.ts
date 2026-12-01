/**
 * Ponta a ponta: da revisão para a relação em PDF (baixar e imprimir).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("gera a relação, baixa o PDF com nome certo e abre a impressão", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("link", { name: "Gerar relação" }).click();
  await expect(page).toHaveURL(/\/relacao/);

  const baixar = page.getByRole("link", { name: "Baixar PDF" });
  await expect(baixar).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), baixar.click()]);
  expect(download.suggestedFilename()).toBe("relacao-2026-001-cliente-teste.pdf");
  const caminho = await download.path();
  const { statSync } = await import("node:fs");
  expect(statSync(caminho).size).toBeGreaterThan(5_000);

  await page.getByRole("button", { name: "Imprimir" }).click();
  await expect(page.locator('iframe[title="Impressão da relação"]')).toHaveCount(1);
});

test("avisa quantos itens ainda têm dado estimado ou a conferir", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("link", { name: "Gerar relação" }).click();
  await expect(page.getByText(/com dado estimado ou a conferir/)).toBeVisible({ timeout: 20_000 });
});
