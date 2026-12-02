/**
 * Ponta a ponta: da revisão para a relação em PDF (baixar e imprimir).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("gera a relação, baixa o PDF com nome certo e abre a impressão", async ({ page }) => {
  test.setTimeout(90_000); // cria o projeto, gera o PDF, abre o PDF para contar as imagens e imprime
  await criarProjetoDemonstracao(page);
  await page.getByRole("link", { name: "Gerar relação" }).click();
  await expect(page).toHaveURL(/\/relacao/);

  const baixar = page.getByRole("link", { name: "Baixar PDF" });
  await expect(baixar).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), baixar.click()]);
  expect(download.suggestedFilename()).toBe("relacao-2026-001-cliente-teste.pdf");
  const caminho = await download.path();
  const { copyFileSync, readFileSync, statSync } = await import("node:fs");
  expect(statSync(caminho).size).toBeGreaterThan(5_000);
  copyFileSync(caminho, "test-results/relacao-amostra.pdf"); // para conferir de olho

  // Cada esquadria da relação sai com o desenho do modelo (logo + 3 desenhos).
  const { getDocument, OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({ data: new Uint8Array(readFileSync(caminho)) }).promise;
  const ops = await (await doc.getPage(1)).getOperatorList();
  const imagens = ops.fnArray.filter((f) => f === OPS.paintImageXObject).length;
  expect(imagens).toBeGreaterThanOrEqual(4);

  await page.getByRole("button", { name: "Imprimir" }).click();
  await expect(page.locator('iframe[title="Impressão da relação"]')).toHaveCount(1);
});

test("avisa quantos itens ainda têm dado estimado ou a conferir", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("link", { name: "Gerar relação" }).click();
  await expect(page.getByText(/com dado estimado ou a conferir/)).toBeVisible({ timeout: 20_000 });
});

test("baixar o PDF ou a planilha marca o projeto como concluído no início", async ({ page }) => {
  test.setTimeout(90_000); // gera o PDF
  await criarProjetoDemonstracao(page, "Cliente Baixou");
  await page.getByRole("link", { name: "Gerar relação" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Baixar PDF" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole("link", { name: "Início" }).first().click();
  await expect(page.getByRole("article", { name: "Cliente Baixou" }).getByText("Concluído")).toBeVisible();
});
