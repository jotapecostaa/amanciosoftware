/**
 * Ponta a ponta: Deca, o assistente (modo demonstração, sem rede).
 * Guarda na memória, muda item do projeto aberto com Desfazer, memória em Ajustes.
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("Deca guarda memória, muda item com Desfazer e a memória aparece em Ajustes", async ({ page }) => {
  test.setTimeout(90_000); // cria o projeto, conversa e vai a Ajustes
  const id = await criarProjetoDemonstracao(page);
  await page.goto(`/projeto/${id}/revisao?simulado=1`);
  await page.getByRole("button", { name: "Deca, assistente" }).click();
  const deca = page.getByRole("dialog", { name: "Deca" });
  await expect(deca.getByRole("img", { name: /mascote/ })).toBeVisible();
  await expect(deca.getByText("Oi, eu sou o Deca")).toBeVisible();

  const campo = deca.getByLabel("Mensagem para o Deca");
  await campo.fill("Lembra que janela de banheiro aqui é maxim-ar");
  await campo.press("Enter");
  await expect(deca.getByText("Guardei: janela de banheiro aqui é maxim-ar")).toBeVisible();

  await campo.fill("Deixa a J01 com 4 folhas");
  await deca.getByRole("button", { name: "Enviar" }).click();
  const feito = deca.getByRole("list", { name: "O que o Deca fez" }).getByRole("listitem").filter({ hasText: "J01: modelo JANELA DE CORRER 04 FOLHAS" });
  await expect(feito).toBeVisible();
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText("04 FOLHAS");

  await feito.getByRole("button", { name: "Desfazer" }).click();
  await expect(feito).toContainText("Desfeito");
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText("02 FOLHAS");

  await page.getByRole("button", { name: "Fechar o Deca" }).click();
  await expect(deca).toBeHidden();
  await page.getByRole("link", { name: "Ajustes" }).click();
  const ajustes = page.getByRole("main");
  await expect(ajustes.getByText("janela de banheiro aqui é maxim-ar")).toBeVisible();
  await expect(ajustes.getByText(/^Hábito geral ·/)).toBeVisible();

  // Cada projeto tem a sua conversa: fora do projeto, o Deca começa do zero.
  await page.getByRole("button", { name: "Deca, assistente" }).click();
  await expect(deca.getByText("Oi, eu sou o Deca")).toBeVisible();
  await expect(deca.getByText("Deixa a J01 com 4 folhas")).toHaveCount(0);
});

test("sem chave, o Deca manda para Ajustes; no celular abre em tela cheia e fecha com Esc", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Deca, assistente" }).click();
  const deca = page.getByRole("dialog", { name: "Deca" });
  await expect(deca.getByText("Falta a chave grátis do Gemini")).toBeVisible();
  const caixa = await deca.boundingBox();
  expect(caixa?.width).toBe(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await deca.getByLabel("Mensagem para o Deca").press("Escape");
  await expect(deca).toBeHidden();

  // "Abrir Ajustes" leva para Ajustes e fecha o painel (no celular ele cobria a tela).
  await page.getByRole("button", { name: "Deca, assistente" }).click();
  await deca.getByRole("link", { name: "Abrir Ajustes" }).click();
  await expect(page.getByRole("heading", { name: "Ajustes", level: 1 })).toBeVisible();
  await expect(deca).toBeHidden();
});
