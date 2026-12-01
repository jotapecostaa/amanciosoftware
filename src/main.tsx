/**
 * Ponto de entrada: carrega os estilos e monta o app com as rotas.
 * Site atualizado com a aba aberta: o arquivo antigo de uma tela some e o Vite avisa
 * ("vite:preloadError"); recarrega uma vez para pegar a versão nova.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { rotas } from "./app/rotas";
import { recarregarUmaVez } from "./lib/recarregar";
import "./styles/global.css";

window.addEventListener("vite:preloadError", (ev) => {
  if (recarregarUmaVez()) ev.preventDefault();
});

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado no index.html");

createRoot(raiz).render(
  <StrictMode>
    <RouterProvider router={rotas} />
  </StrictMode>,
);
