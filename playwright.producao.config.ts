/**
 * Testes ponta a ponta contra a VERSÃO DE PRODUÇÃO (build do Vite servido pelo
 * "vite preview"), como vai rodar no Cloudflare Pages. Uso: npm run e2e:producao
 */
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: ["base.spec.ts", "fluxo-envio.spec.ts", "relacao.spec.ts", "interacao.spec.ts"],
  use: { ...base.use, baseURL: "http://localhost:4173" },
  webServer: {
    command: "npx vite build && npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
