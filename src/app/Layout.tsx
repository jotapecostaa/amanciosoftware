/**
 * Moldura de todas as telas: topo fixo (logo, navegação, tema), conteúdo da
 * rota, rodapé com a logo oficial e fotos de obra, e os avisos rápidos.
 * A troca de tela usa View Transitions do navegador (suave, sem biblioteca).
 */
import { FilePlus2, Home, Settings } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import { LogoOficial, Logo } from "../components/marca/Logo";
import { AlternarTema } from "../components/tema/AlternarTema";
import { ProvedorAvisos } from "../components/ui/Avisos";

const NAVEGACAO = [
  { para: "/", rotulo: "Início", Icone: Home },
  { para: "/novo", rotulo: "Novo projeto", Icone: FilePlus2 },
  { para: "/ajustes", rotulo: "Ajustes", Icone: Settings },
] as const;

const FOTOS = [
  { nome: "montagem", alt: "Quadro de alumínio sendo montado na fábrica da Amancio" },
  { nome: "instalacao", alt: "Instalação de esquadria de alumínio em obra" },
  { nome: "obra-casa-de-campo", alt: "Casa de campo com esquadrias de alumínio da Amancio" },
] as const;

function Rodape() {
  return (
    <footer className="mt-16 border-t border-linha bg-superficie">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
        <div className="flex flex-col gap-3">
          <LogoOficial />
          <p className="text-sm text-suave">Fábrica de esquadrias de alumínio em Joinville-SC. Amancio Scan é a ferramenta interna de orçamento.</p>
        </div>
        <ul className="grid grid-cols-3 gap-2" aria-label="Obras da Amancio">
          {FOTOS.map((f) => (
            <li key={f.nome} className="overflow-hidden rounded-xl">
              <picture>
                <source type="image/avif" srcSet={`/fotos/${f.nome}-1000.avif`} />
                <img
                  src={`/fotos/${f.nome}-1000.webp`}
                  alt={f.alt}
                  width={1000}
                  height={750}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover outline-1 -outline-offset-1 outline-black/10 transition-transform duration-500 ease-suave hover:scale-105 escuro:outline-white/10"
                />
              </picture>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

export function Layout() {
  return (
    <ProvedorAvisos>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-superficie focus:px-4 focus:py-2"
        >
          Pular para o conteúdo
        </a>
        <header className="sticky top-0 z-40 border-b border-linha bg-veu backdrop-blur-md [view-transition-name:topo]">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link to="/" viewTransition aria-label="Amancio Scan — início" className="shrink-0 rounded-lg">
              <Logo />
            </Link>
            <nav aria-label="Principal" className="flex items-center gap-1">
              {NAVEGACAO.map(({ para, rotulo, Icone }) => (
                <NavLink
                  key={para}
                  to={para}
                  end={para === "/"}
                  viewTransition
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
        <Rodape />
      </div>
    </ProvedorAvisos>
  );
}
