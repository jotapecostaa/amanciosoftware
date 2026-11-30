/**
 * Ponto de entrada: carrega os estilos e monta o app com as rotas.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { rotas } from "./app/rotas";
import "./styles/global.css";

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado no index.html");

createRoot(raiz).render(
  <StrictMode>
    <RouterProvider router={rotas} />
  </StrictMode>,
);
