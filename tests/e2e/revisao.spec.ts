/**
 * Ponta a ponta: tela de revisão (lista, edição, categorias, atalhos, celular).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("lista os itens, mostra o que está fora da relação e a origem no projeto", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  for (const codigo of ["J01", "J02", "P01", "P02"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^${codigo}\\b`) })).toBeVisible();
  }
  await expect(page.getByText("3 na relação")).toBeVisible();
  await expect(page.getByRole("button", { name: /^P02/ })).toContainText("Fora da relação");
  // o visor mostra a página de origem do item selecionado
  await expect(page.getByRole("img", { name: /projeto-ficticio\.pdf, página 1/ }).first()).toBeVisible();
});

test("editar a medida marca o campo como Editado", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  const largura = page.getByLabel("Largura (mm)");
  await largura.fill("1250");
  await largura.blur();
  await expect(page.getByRole("group", { name: "Medida" }).getByText("Editado")).toBeVisible();
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText("1.250 × 1.000 mm");
});

test("tirar uma categoria inteira da relação atualiza a contagem", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /Porta de correr/, pressed: true }).click();
  await expect(page.getByText("2 na relação")).toBeVisible();
  await expect(page.getByRole("button", { name: /^P01/ })).toContainText("Fora da relação");
});

test("atalhos: J desce para o próximo item, X tira da relação", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.locator("body").press("Escape");
  await page.keyboard.press("j");
  await expect(page.getByRole("button", { name: /^J02/ })).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("x");
  await expect(page.getByText("2 na relação")).toBeVisible();
});

test("no celular (375px) vira abas Itens | Página, sem rolagem lateral", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await criarProjetoDemonstracao(page);
  await expect(page.getByRole("tab", { name: "Itens" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Página" }).click();
  await expect(page.getByRole("img", { name: /projeto-ficticio\.pdf, página/ }).first()).toBeVisible();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBe(0);
});

test("item sem medida: digitar largura e depois altura salva a medida", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: "Adicionar item" }).click();
  const grupo = page.getByRole("group", { name: "Medida" });
  await grupo.getByLabel("Largura (mm)").fill("900");
  await grupo.getByLabel("Largura (mm)").blur();
  await grupo.getByLabel("Altura (mm)").fill("2100");
  await grupo.getByLabel("Altura (mm)").blur();
  await expect(page.getByRole("button", { name: /^Sem código/ })).toContainText("900 × 2.100 mm");
});
