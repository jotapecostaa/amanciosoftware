/**
 * Ponta a ponta: tela que não carrega (ex.: deploy novo com a aba aberta, internet caiu).
 * Em vez da tela técnica do React Router, o app tenta recarregar uma vez e, se não
 * resolver, explica e oferece "Recarregar", com o topo e a navegação no lugar.
 */
import { expect, test } from "@playwright/test";

test("tela que não carrega: recarrega uma vez sozinha e depois explica, sem tela técnica", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  let pedidos = 0;
  await page.route(/ajustes\/Ajustes\.tsx/, (r) => {
    pedidos++;
    return r.abort();
  });
  await page.getByRole("link", { name: "Ajustes" }).first().click();

  await expect(page.getByRole("heading", { name: "Esta tela não abriu" })).toBeVisible({ timeout: 15_000 });
  expect(pedidos).toBe(2); // tentou, recarregou uma vez, tentou de novo e parou
  await expect(page.getByText("Hey developer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Recarregar" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Início" }).first()).toBeVisible(); // topo continua

  await page.unroute(/ajustes\/Ajustes\.tsx/);
  await page.getByRole("button", { name: "Recarregar" }).click();
  await expect(page.getByRole("heading", { name: "Ajustes", level: 1 })).toBeVisible();
});
