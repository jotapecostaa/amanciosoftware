/**
 * Ponta a ponta: recursos interativos (avisos com desfazer, copiar para o W.Vetro,
 * próximo a conferir, confirmar item, zoom do visor, atalhos, planilha, início).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("tirar da relação mostra aviso com Desfazer, que devolve o item", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.getByRole("button", { name: "Tirar da relação" }).click();
  await expect(page.getByText("2 na relação")).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByText("3 na relação")).toBeVisible();
});

test("aviso com Desfazer não some enquanto o mouse está em cima", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.clock.install();
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.getByRole("button", { name: "Tirar da relação" }).click();
  const aviso = page.getByRole("status").filter({ hasText: "saiu da relação" });
  await aviso.hover();
  await page.clock.runFor(10_000);
  await expect(aviso).toBeVisible();
  await page.mouse.move(5, 5);
  await page.clock.runFor(7_000);
  await expect(aviso).toBeHidden();
});

test("remover item tem Desfazer", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J02/ }).click();
  await page.getByRole("button", { name: "Remover item" }).click();
  await expect(page.getByRole("button", { name: /^J02/ })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByRole("button", { name: /^J02/ })).toBeVisible();
});

test("copiar para o W.Vetro coloca a linha do item na área de transferência", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.getByRole("button", { name: "Copiar para o W.Vetro" }).click();
  await expect(page.getByRole("status")).toContainText("Copiado");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^J01 · JANELA DE CORRER 02 FOLHAS \| PERSIANA INTEGRADA · 1200 x 1000 mm/);
});

test("próximo a conferir leva ao item pendente e confirmar item resolve", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await expect(page.getByText("2 para conferir")).toBeVisible();
  await page.getByRole("button", { name: "Próximo a conferir" }).click();
  await expect(page.getByRole("button", { name: /^J02/ })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Confirmar item" }).click();
  await expect(page.getByText("1 para conferir")).toBeVisible();
  await page.getByRole("status").filter({ hasText: "confirmado" }).getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByText("2 para conferir")).toBeVisible();
});

test("zoom do visor e atalhos de teclado", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  const visor = page.locator("[data-zoom]");
  await expect(visor).toHaveAttribute("data-zoom", "1");
  await page.getByRole("button", { name: "Aproximar" }).click();
  await expect(visor).toHaveAttribute("data-zoom", "1.5");
  await page.getByRole("button", { name: "Ajustar à tela" }).click();
  await expect(visor).toHaveAttribute("data-zoom", "1");
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Atalhos do teclado" })).toBeVisible();
});

test("Ctrl + roda do mouse dá zoom só no visor (o navegador não aumenta o site junto)", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  const visor = page.getByTestId("area-pagina");
  await expect(visor).toHaveAttribute("data-zoom", "1");
  const bloqueou = await visor.evaluate((area) => {
    const ev = new WheelEvent("wheel", { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true, clientX: 50, clientY: 50 });
    area.parentElement!.dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  expect(bloqueou).toBe(true);
  await expect(visor).toHaveAttribute("data-zoom", "1.5");
});

test("atalhos não agem por trás de um diálogo aberto", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /Atalhos/ }).click();
  await expect(page.getByRole("dialog", { name: "Atalhos do teclado" })).toBeVisible();
  await page.keyboard.press("x");
  await page.keyboard.press("j");
  await page.keyboard.press("Escape"); // fecha só o diálogo
  await expect(page.getByRole("dialog", { name: "Atalhos do teclado" })).toBeHidden();
  await expect(page.getByText("3 na relação")).toBeVisible();
  await expect(page.getByRole("button", { name: /^J01/ })).toHaveAttribute("aria-current", "true");
});

test("relação também sai em planilha CSV", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("link", { name: "Gerar relação" }).click();
  const csv = page.getByRole("link", { name: "Baixar planilha" });
  await expect(csv).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), csv.click()]);
  expect(download.suggestedFilename()).toBe("relacao-2026-001-cliente-teste.csv");
});

test("início: aviso de chave, cartão do projeto com miniatura e progresso", async ({ page }) => {
  await criarProjetoDemonstracao(page, "Construtora Alfa");
  await page.goto("/");
  await expect(page.getByRole("main").getByText("Falta a chave grátis do Gemini")).toBeVisible();
  const cartao = page.getByRole("article", { name: "Construtora Alfa" });
  await expect(cartao.getByRole("img", { name: /Primeira página/ })).toBeVisible();
  await expect(cartao).toContainText("1 de 3 conferidos");
});
