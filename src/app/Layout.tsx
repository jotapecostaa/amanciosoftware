/**
 * Moldura de todas as telas: topo fixo (logo, navegação e o Deca), conteúdo da rota,
 * rodapé de uma linha com a logo oficial, e os avisos rápidos.
 * A troca de tela usa View Transitions do navegador (suave, sem biblioteca).
 */
import { FilePlus2, Home, Settings } from "lucide-react";
import { useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { LogoOficial, Logo } from "../components/marca/Logo";
import { ProvedorAvisos } from "../components/ui/Avisos";
import { RostoDeca } from "./deca/Mascote";
import { PainelDeca } from "./deca/PainelDeca";

const NAVEGACAO = [
  { para: "/", rotulo: "Início", Icone: Home },
  { para: "/novo", rotulo: "Novo projeto", Icone: FilePlus2 },
  { para: "/ajustes", rotulo: "Ajustes", Icone: Settings },
] as const;

const TELAS_DO_PROJETO: Record<string, string> = { analise: "Análise do projeto", revisao: "Revisão do projeto", relacao: "Relação do projeto" };

/** Onde a pessoa está (para o Deca): projeto aberto e nome da tela. */
export function telaAtual(caminho: string): { projetoId: string | null; tela: string } {
  const projeto = /^\/projeto\/([^/]+)\/([^/]+)/.exec(caminho);
  if (projeto) return { projetoId: decodeURIComponent(projeto[1]!), tela: TELAS_DO_PROJETO[projeto[2]!] ?? "Projeto" };
  const tela = caminho === "/" ? "Início" : caminho.startsWith("/novo") ? "Novo projeto" : caminho.startsWith("/ajustes") ? "Ajustes" : "Outra tela";
  return { projetoId: null, tela };
}

/** Rodapé discreto: uma linha, para não tirar o foco do sistema. */
function Rodape() {
  return (
    <footer className="mt-12 border-t border-linha">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 text-xs text-suave sm:px-6">
        <LogoOficial />
        <p>Amancio Esquadrias · Joinville-SC · uso interno</p>
      </div>
    </footer>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const { projetoId, tela } = telaAtual(pathname);
  const [decaAberto, setDecaAberto] = useState(false);
  const botaoDeca = useRef<HTMLButtonElement>(null);
  const fecharDeca = () => {
    setDecaAberto(false);
    botaoDeca.current?.focus();
  };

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
              <button
                ref={botaoDeca}
                type="button"
                onClick={() => (decaAberto ? fecharDeca() : setDecaAberto(true))}
                aria-expanded={decaAberto}
                aria-controls="painel-deca"
                aria-label="Deca, assistente"
                className={`ml-1 flex h-11 items-center gap-2 rounded-full border pr-3 pl-1.5 max-sm:pr-1.5 text-sm font-medium transition-colors duration-200 ease-suave ${
                  decaAberto ? "border-acao/60 bg-superficie-2 text-texto" : "border-linha text-suave hover:text-texto"
                }`}
              >
                <RostoDeca className="size-8" />
                <span className="hidden sm:inline">Deca</span>
              </button>
            </nav>
          </div>
        </header>
        <main id="conteudo" className="flex-1">
          <Outlet />
        </main>
        <Rodape />
        <PainelDeca aberto={decaAberto} aoFechar={fecharDeca} projetoId={projetoId} tela={tela} />
      </div>
    </ProvedorAvisos>
  );
}
