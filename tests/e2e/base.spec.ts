/**
 * Ponta a ponta: casca do app (logo, navegação, tema, sem erros, sem rolagem lateral).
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

test("o botão de tema troca entre claro e escuro e a escolha sobrevive ao recarregar", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "claro");

  await page.getByRole("button", { name: /tema/i }).click();
  await expect(html).toHaveAttribute("data-theme", "escuro");

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "escuro");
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
