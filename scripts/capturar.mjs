/**
 * Captura telas do app para conferência visual (larguras × temas).
 *
 * Uso: node scripts/capturar.mjs <url> <pasta-saida> <largura:tema> [...]
 * Ex.: node scripts/capturar.mjs http://localhost:5199/ tests/e2e/capturas 375:claro 1440:escuro
 * Usa o Chrome instalado no PC. A pasta tests/e2e/capturas é ignorada pelo git.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [, , url, saida, ...combinacoes] = process.argv;
if (!url || !saida || combinacoes.length === 0) {
  console.error("Uso: node scripts/capturar.mjs <url> <pasta> <largura:tema> [...]");
  process.exit(1);
}
mkdirSync(saida, { recursive: true });

const navegador = await chromium.launch({ channel: "chrome" });
for (const combinacao of combinacoes) {
  const [largura, tema] = combinacao.split(":");
  const pagina = await navegador.newPage({
    viewport: { width: Number(largura), height: 800 },
    colorScheme: tema === "escuro" ? "dark" : "light",
  });
  await pagina.goto(url, { waitUntil: "networkidle" });
  await pagina.waitForTimeout(400);
  const nome = new URL(url).pathname.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "inicio";
  await pagina.screenshot({ path: `${saida}/${nome}-${largura}-${tema}.png`, fullPage: true });
  await pagina.close();
}
await navegador.close();
