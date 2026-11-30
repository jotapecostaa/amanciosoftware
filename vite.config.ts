/**
 * Configuração do Vite: React + Tailwind CSS 4.
 * O app é estático (roda todo no navegador) e é publicado no Cloudflare Pages.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
