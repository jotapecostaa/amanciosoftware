/**
 * Moldura de todas as telas: topo fixo com logo, navegação e troca de tema.
 * O conteúdo de cada rota entra no <Outlet />.
 */
import { FilePlus2, Home, Settings } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { Logo } from "../components/marca/Logo";
import { AlternarTema } from "../components/tema/AlternarTema";

const NAVEGACAO = [
  { para: "/", rotulo: "Início", Icone: Home },
  { para: "/novo", rotulo: "Novo projeto", Icone: FilePlus2 },
  { para: "/ajustes", rotulo: "Ajustes", Icone: Settings },
] as const;

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-superficie focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-40 border-b border-linha bg-veu backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="Amancio Scan — início" className="shrink-0 rounded-lg">
            <Logo />
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            {NAVEGACAO.map(({ para, rotulo, Icone }) => (
              <NavLink
                key={para}
                to={para}
                end={para === "/"}
                aria-label={rotulo}
                className={({ isActive }) =>
                  `flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors duration-200 ease-suave ${
                    isActive ? "bg-superficie-2 text-texto" : "text-suave hover:text-texto"
                  }`
                }
              >
                <Icone className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                <span className="hidden md:inline">{rotulo}</span>
              </NavLink>
            ))}
            <AlternarTema />
          </nav>
        </div>
      </header>
      <main id="conteudo" className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
