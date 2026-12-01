/**
 * Tela inicial: uma promessa e uma ação (soltar os arquivos) sobre foto real
 * de obra da Amancio; os 3 passos do uso; aviso quando falta a chave do Gemini;
 * e os projetos salvos.
 */
import { FileUp, KeyRound, Printer, ScanText, type LucideIcon } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { AreaSoltar } from "../../components/AreaSoltar";
import { Botao } from "../../components/ui/Botao";
import { lerAjuste } from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { AJUSTE_CHAVE } from "../analise/obterAnalisador";
import { CotaResumo } from "../ajustes/CotaGemini";
import { ListaProjetos } from "./ListaProjetos";

const PASSOS: { Icone: LucideIcon; titulo: string; texto: string }[] = [
  { Icone: FileUp, titulo: "Solte o projeto", texto: "PDF, planta ou foto." },
  { Icone: ScanText, titulo: "Revise com a página ao lado", texto: "Cada dado mostra de onde veio." },
  { Icone: Printer, titulo: "Imprima a relação", texto: "Pronta para lançar no W.Vetro." },
];

function AvisoChave() {
  const chave = useConsulta(() => lerAjuste(AJUSTE_CHAVE, ""), []);
  if (chave === undefined || chave.trim()) return null;
  return (
    <div className="mb-8 flex flex-col gap-4 rounded-cartao border border-estimado/30 bg-estimado-fundo p-5 sm:flex-row sm:items-center">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-superficie text-estimado">
        <KeyRound className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="flex-1">
        <p className="font-semibold text-texto">Falta a chave grátis do Gemini</p>
        <p className="text-sm text-suave">
          Leva 1 minuto. Enquanto isso, veja a{" "}
          <Link to="/novo?simulado=1" viewTransition className="font-medium text-destaque underline underline-offset-2">
            demonstração
          </Link>
          .
        </p>
      </div>
      <Botao para="/ajustes" Icone={KeyRound}>
        Configurar chave
      </Botao>
    </div>
  );
}

export function Inicio() {
  const navegar = useNavigate();
  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-linha">
        <picture>
          <source type="image/avif" srcSet="/fotos/hero-1000.avif 1000w, /fotos/hero-1600.avif 1600w" sizes="100vw" />
          <source type="image/webp" srcSet="/fotos/hero-1000.webp 1000w, /fotos/hero-1600.webp 1600w" sizes="100vw" />
          <img
            src="/fotos/hero-1600.webp"
            alt="Casa contemporânea com fachada de esquadrias de alumínio da Amancio"
            width={1600}
            height={1200}
            fetchPriority="high"
            className="absolute inset-0 -z-20 size-full object-cover object-[70%_40%]"
          />
        </picture>
        {/* Véu: garante leitura do texto nos dois temas, deixando a obra aparecer à direita. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-fundo via-fundo/90 to-fundo/30 max-md:bg-fundo/85" />

        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-14 pb-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_24rem] md:pt-24 md:pb-16">
          <div>
            <h1 className="max-w-[13ch] text-[length:var(--text-hero)] leading-[1.02] font-medium tracking-[-0.035em] text-balance">
              Solte o projeto. Receba a relação.
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg text-suave">
              PDF ou foto da planta. O Amancio Scan separa as esquadrias de alumínio e deixa a relação pronta para o W.Vetro.
            </p>
          </div>
          <AreaSoltar compacta aoReceber={(arquivos) => navegar("/novo", { state: { arquivos }, viewTransition: true })} />
        </div>

        <ol className="mx-auto grid max-w-7xl gap-3 px-4 pb-10 sm:grid-cols-3 sm:px-6 md:pb-14">
          {PASSOS.map(({ Icone, titulo, texto }, i) => (
            <li key={titulo} className="flex items-center gap-3 rounded-2xl border border-linha bg-superficie/80 p-3 backdrop-blur">
              <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-superficie-2 text-destaque">
                <Icone className="size-5" strokeWidth={1.75} aria-hidden />
                <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-acao text-[0.625rem] font-bold text-acao-texto">{i + 1}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{titulo}</span>
                <span className="block text-xs text-suave">{texto}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <AvisoChave />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-semibold">Projetos</h2>
          <CotaResumo />
        </div>
        <ListaProjetos />
      </section>
    </>
  );
}

export { Inicio as Component };
