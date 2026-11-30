/**
 * Mapa de rotas do app. Todas as telas ficam dentro do Layout (topo + navegação).
 */
import { createBrowserRouter } from "react-router";
import { Layout } from "./Layout";
import { Provisoria } from "./Provisoria";

export const rotas = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, element: <Provisoria titulo="Solte o projeto. Receba a relação." /> },
      { path: "novo", element: <Provisoria titulo="Novo projeto" /> },
      { path: "projeto/:id/analise", element: <Provisoria titulo="Análise" /> },
      { path: "projeto/:id/revisao", element: <Provisoria titulo="Revisão" /> },
      { path: "projeto/:id/relacao", element: <Provisoria titulo="Relação" /> },
      { path: "ajustes", element: <Provisoria titulo="Ajustes" /> },
      { path: "*", element: <Provisoria titulo="Página não encontrada" /> },
    ],
  },
]);
