/**
 * Captura telas do app para conferência visual (várias larguras).
 *
 * Uso: node scripts/capturar.mjs <url> <pasta-saida> <largura> [...]
 * Ex.: node scripts/capturar.mjs http://localhost:5199/ tests/e2e/capturas 375 1440
 * Usa o Chrome instalado no PC. A pasta tests/e2e/capturas é ignorada pelo git.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [, , url, saida, ...larguras] = process.argv;
if (!url || !saida || larguras.length === 0) {
  console.error("Uso: node scripts/capturar.mjs <url> <pasta> <largura> [...]");
  process.exit(1);
}
mkdirSync(saida, { recursive: true });

const navegador = await chromium.launch({ channel: "chrome" });
for (const largura of larguras) {
  const pagina = await navegador.newPage({ viewport: { width: Number(largura), height: 800 } });
  await pagina.goto(url, { waitUntil: "networkidle" });
  await pagina.waitForTimeout(400);
  const nome = new URL(url).pathname.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "inicio";
  await pagina.screenshot({ path: `${saida}/${nome}-${largura}.png`, fullPage: true });
  await pagina.close();
}
await navegador.close();
