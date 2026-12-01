/**
 * Mapa de rotas. Cada tela é carregada sob demanda (`lazy`), então a primeira
 * abertura baixa só o necessário. Todas ficam dentro do Layout (topo + navegação).
 */
import { createBrowserRouter } from "react-router";
import { Layout } from "./Layout";
import { Provisoria } from "./Provisoria";

export const rotas = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    HydrateFallback: () => null,
    children: [
      { index: true, lazy: () => import("./inicio/Inicio") },
      { path: "novo", lazy: () => import("./novo/Novo") },
      { path: "projeto/:id/analise", lazy: () => import("./analise/Analise") },
      { path: "projeto/:id/revisao", element: <Provisoria titulo="Revisão" /> },
      { path: "projeto/:id/relacao", element: <Provisoria titulo="Relação" /> },
      { path: "ajustes", element: <Provisoria titulo="Ajustes" /> },
      { path: "*", element: <Provisoria titulo="Página não encontrada" /> },
    ],
  },
]);
