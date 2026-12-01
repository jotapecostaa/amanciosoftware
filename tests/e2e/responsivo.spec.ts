/**
 * Ponta a ponta: todas as telas × larguras (320 a 1440) × temas.
 * Confere: sem rolagem lateral, sem erro no console e sem falha de
 * acessibilidade séria (axe: contraste, rótulos, nomes de botão...).
 * Salva capturas em tests/e2e/capturas (ignoradas pelo git).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

const LARGURAS = [320, 375, 768, 1024, 1440];
const TEMAS = ["claro", "escuro"] as const;

async function conferir(page: Page, nome: string, largura: number, tema: string) {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra, `${nome} ${largura}px ${tema}: rolagem lateral`).toBe(0);
  await page.screenshot({ path: `tests/e2e/capturas/todas/${nome}-${largura}-${tema}.png`, fullPage: true });
}

for (const tema of TEMAS) {
  test(`todas as telas em todas as larguras — tema ${tema}`, async ({ page }) => {
    test.setTimeout(180_000);
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));
    page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
    await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });

    const id = await criarProjetoDemonstracao(page);
    const telas: [string, string][] = [
      ["inicio", "/"],
      ["novo", "/novo"],
      ["revisao", `/projeto/${id}/revisao?simulado=1`],
      ["relacao", `/projeto/${id}/relacao?simulado=1`],
      ["ajustes", "/ajustes"],
    ];

    for (const largura of LARGURAS) {
      await page.setViewportSize({ width: largura, height: 900 });
      for (const [nome, rota] of telas) {
        await page.goto(rota);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        if (nome === "relacao") await expect(page.getByRole("link", { name: "Baixar PDF" })).toBeVisible({ timeout: 20_000 });
        await conferir(page, nome, largura, tema);
      }
    }
    expect(erros).toEqual([]);
  });

  test(`acessibilidade (axe) sem falha séria — tema ${tema}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
    const id = await criarProjetoDemonstracao(page);
    await page.getByRole("button", { name: /^J01/ }).click(); // editor aberto entra na checagem
    const rotas = ["/", "/novo", `/projeto/${id}/revisao?simulado=1`, "/ajustes"];
    for (const rota of rotas) {
      if (rota !== `/projeto/${id}/revisao?simulado=1`) await page.goto(rota);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const graves = r.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${rota} · ${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(graves, graves.join("\n")).toEqual([]);
    }
  });
}
