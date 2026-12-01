/**
 * Logo da Amancio Esquadrias (Joinville-SC, desde 1990).
 *
 * Conferida com a logo oficial (amancio-site/assets/marca/logo-zoom.png, cores medidas
 * nos pixels): quadro com moldura dupla e quatro cantos "Γ" em ARDÓSIA #3D5469,
 * "Amancio" em MARINHO #001C51, "ESQUADRIAS" espaçado em ardósia e "desde 1990"
 * manuscrito em VERDE #18BC9C.
 *
 * - <Logo />: versão vetorial do topo (cores oficiais no tema claro, versão clara no
 *   escuro) + selo "Scan" do produto.
 * - <LogoOficial />: a imagem oficial, com "desde 1990", sobre fundo branco
 *   (rodapé). O PDF usa o mesmo arquivo (public/marca/logo-amancio.png).
 */

/** Só o quadro da marca. Cores pelos tokens --color-marca-*. Decorativo. */
export function MarcaLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden className={`text-marca-quadro ${className}`}>
      <rect x="1.25" y="1.25" width="41.5" height="41.5" stroke="currentColor" strokeWidth="2.5" />
      <rect x="5.5" y="5.5" width="33" height="33" stroke="currentColor" strokeWidth="1.2" opacity=".5" />
      <path d="M12 20.5V12h8.5M24.5 20.5V12H33M12 33v-8.5h8.5M24.5 33v-8.5H33" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  /** Esconde o selo "Scan". */
  semSelo?: boolean;
}

/** Logo vetorial: quadro + "Amancio" + "ESQUADRIAS" (+ selo "Scan"). */
export function Logo({ className = "", semSelo = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <MarcaLogo className="size-9 shrink-0" />
      {/* Em telas muito estreitas (< 384px) o nome some e fica só o quadro + "Scan". */}
      <span className="flex flex-col max-[24rem]:sr-only">
        <span className="text-[1.375rem] leading-[0.95] font-medium tracking-[-0.02em] text-marca-nome">Amancio</span>
        <span className="mt-1 text-[0.5rem] leading-none font-medium tracking-[0.42em] text-marca-quadro">ESQUADRIAS</span>
      </span>
      {!semSelo && (
        <span className="ml-1 rounded-full bg-acao px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-acao-texto">
          Scan
        </span>
      )}
    </span>
  );
}

/** Logo oficial completa ("desde 1990"), sempre sobre branco como no original. */
export function LogoOficial({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex self-start rounded-xl bg-white px-3 py-2 ring-1 ring-black/5 ${className}`}>
      <img src="/marca/logo-amancio.webp" alt="Amancio Esquadrias, desde 1990" width={1084} height={200} className="h-8 w-auto" loading="lazy" />
    </span>
  );
}
