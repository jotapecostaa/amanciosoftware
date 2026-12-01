/**
 * Tela inicial: uma promessa, uma ação (soltar os arquivos) sobre foto real de
 * obra da Amancio, e abaixo os projetos salvos.
 */
import { useNavigate } from "react-router";
import { AreaSoltar } from "../../components/AreaSoltar";
import { ListaProjetos } from "./ListaProjetos";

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

        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1fr)_24rem] md:py-24">
          <div>
            <h1 className="max-w-[13ch] text-[length:var(--text-hero)] leading-[1.02] font-medium tracking-[-0.035em] text-balance">
              Solte o projeto. Receba a relação.
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg text-suave">
              PDF ou foto da planta. O Amancio Scan separa as esquadrias de alumínio e deixa a relação pronta para o W.Vetro.
            </p>
          </div>
          <AreaSoltar compacta aoReceber={(arquivos) => navegar("/novo", { state: { arquivos } })} />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="mb-4 text-xl font-semibold">Projetos</h2>
        <ListaProjetos />
      </section>
    </>
  );
}

export { Inicio as Component };
