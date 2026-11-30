/**
 * Logo da Amancio Esquadrias em vetor + selo "Scan".
 *
 * O quadro (MarcaLogo) é o mesmo traço do logo oficial, portado do site
 * (amancio-site/src/components/Logo.tsx). Usa `currentColor`, então segue o tema:
 * marinho no tema claro e texto claro no escuro.
 */

/** Só o quadro da marca (quatro cantos de esquadria). Decorativo. */
export function MarcaLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" aria-hidden className={className}>
      <rect x="1.25" y="1.25" width="41.5" height="41.5" stroke="currentColor" strokeWidth="2.5" />
      <rect x="5.5" y="5.5" width="33" height="33" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
      <path
        d="M12 20.5V12h8.5M24.5 20.5V12H33M12 33v-8.5h8.5M24.5 33v-8.5H33"
        stroke="var(--color-acao)"
        strokeWidth="3"
      />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  /** Esconde o selo "Scan" (ex.: rodapé institucional). */
  semSelo?: boolean;
}

/** Logo completo: quadro + "Amancio" + "ESQUADRIAS" + selo "Scan". */
export function Logo({ className = "", semSelo = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-marinho escuro:text-texto ${className}`}>
      <MarcaLogo className="size-9 shrink-0" />
      {/* Em telas muito estreitas (< 384px) o nome some e fica só o quadro + "Scan". */}
      <span className="flex flex-col max-[24rem]:sr-only">
        <span className="text-[1.375rem] leading-[0.95] font-medium tracking-[-0.02em]">Amancio</span>
        <span className="mt-1 text-[0.5rem] leading-none font-medium tracking-[0.42em] opacity-80">
          ESQUADRIAS
        </span>
      </span>
      {!semSelo && (
        <span className="ml-1 rounded-full bg-acao px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-acao-texto">
          Scan
        </span>
      )}
    </span>
  );
}
