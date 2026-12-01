/**
 * Ponta a ponta: casca do app (logo, navegação, tema escuro, sem erros, sem rolagem lateral).
 */
import { expect, test } from "@playwright/test";

test("abre a tela inicial com a logo e sem erros no console", async ({ page }) => {
  const erros: string[] = [];
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  page.on("pageerror", (e) => erros.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Amancio Scan — início" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(erros).toEqual([]);
});

test("tema único escuro, mesmo com o sistema no claro, e sem botão de tema", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(10, 16, 19)");
  await expect(page.getByRole("button", { name: /tema/i })).toHaveCount(0);
});

for (const largura of [320, 1440]) {
  test(`sem rolagem horizontal em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto("/");
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBe(0);
  });
}

test("todas as rotas principais abrem", async ({ page }) => {
  for (const rota of ["/", "/novo", "/ajustes"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
