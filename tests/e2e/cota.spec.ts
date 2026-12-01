/**
 * Ponta a ponta: cota grátis do Gemini de hoje (Ajustes e Início), sem rede.
 * O uso é gravado direto no banco, como se a análise tivesse feito as consultas.
 */
import { expect, test, type Page } from "@playwright/test";

async function comUsoDeHoje(page: Page, consultas: Record<string, number>) {
  await page.goto("/ajustes");
  await page.getByLabel("Chave do Gemini").fill("chave-falsa");
  await page.getByRole("button", { name: "Só salvar" }).click();
  await page.evaluate(
    (consultas) =>
      new Promise<void>((ok) => {
        const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(new Date());
        const abrir = indexedDB.open("amancio-scan");
        abrir.onsuccess = () => {
          const tx = abrir.result.transaction("ajustes", "readwrite");
          tx.objectStore("ajustes").put({ chave: "gemini.uso", valor: { dia, consultas, esgotados: [], limitePorDia: {} } });
          tx.oncomplete = () => ok();
        };
      }),
    consultas,
  );
  await page.reload();
}

test("mostra as consultas de hoje; com o limite digitado, vira barra e aparece no Início", async ({ page }) => {
  await comUsoDeHoje(page, { "gemini-3.8-flash": 186 });
  const cota = page.getByText("Cota grátis de hoje").locator("..");
  await expect(cota).toContainText("186 consultas");
  await expect(cota).toContainText(/Renova às \d\d:\d\d/);

  await cota.getByLabel("Limite por dia").first().fill("250");
  await cota.getByLabel("Limite por dia").first().press("Enter");
  await expect(cota).toContainText("186 de 250");
  await expect(cota.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "74");

  await page.getByRole("link", { name: "Início", exact: true }).click();
  await expect(page.getByRole("link", { name: /Cota grátis do Gemini hoje: 186 de 250/ })).toBeVisible();
});
