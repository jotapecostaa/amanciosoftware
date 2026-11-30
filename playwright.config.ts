/**
 * Testes de ponta a ponta (Playwright).
 * Usa o Google Chrome instalado no PC (canal "chrome"), sem baixar navegador.
 * Sobe o app com `vite` antes dos testes.
 */
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5199",
    channel: "chrome",
    headless: true,
  },
  webServer: {
    command: "npx vite --port 5199 --strictPort",
    url: "http://localhost:5199",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
