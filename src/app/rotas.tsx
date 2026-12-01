/**
 * Mapa de rotas. Cada tela é carregada sob demanda (`lazy`), então a primeira
 * abertura baixa só o necessário. Todas ficam dentro do Layout (topo + navegação).
 * Tela que quebra ou não carrega mostra o ErroTela, com o topo no lugar.
 */
import { createBrowserRouter } from "react-router";
import { ErroTela } from "./ErroTela";
import { Layout } from "./Layout";

export const rotas = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    ErrorBoundary: ErroTela, // o próprio topo quebrou (raro): só a mensagem
    HydrateFallback: () => null,
    children: [
      {
        ErrorBoundary: ErroTela,
        children: [
          { index: true, lazy: () => import("./inicio/Inicio") },
          { path: "novo", lazy: () => import("./novo/Novo") },
          { path: "projeto/:id/analise", lazy: () => import("./analise/Analise") },
          { path: "projeto/:id/revisao", lazy: () => import("./revisao/Revisao") },
          { path: "projeto/:id/relacao", lazy: () => import("./relacao/Relacao") },
          { path: "ajustes", lazy: () => import("./ajustes/Ajustes") },
          { path: "*", lazy: () => import("./NaoEncontrada") },
        ],
      },
    ],
  },
]);
