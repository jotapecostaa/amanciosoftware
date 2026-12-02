/**
 * Botão padrão do app. Variantes: primario (ação principal, verde),
 * secundario (contorno), fantasma (sem fundo) e perigo (excluir).
 * Alvo mínimo de 44 px. `carregando` mostra o giro e bloqueia clique duplo.
 * Com `para`, vira link de navegação; com `baixar`, link de download (mesmo visual).
 * Nos links, `onClick` também roda (ex.: marcar concluído ao baixar) e `disabled`
 * vira um botão desativado (link não tem "desativado").
 */
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";

type Variante = "primario" | "secundario" | "fantasma" | "perigo";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-acao text-acao-texto hover:brightness-105 active:brightness-95 shadow-cartao",
  secundario: "border border-linha bg-superficie text-texto hover:bg-superficie-2",
  fantasma: "text-suave hover:bg-superficie-2 hover:text-texto",
  perigo: "border border-linha bg-superficie text-conferir hover:bg-conferir-fundo",
};

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-[background-color,filter,transform,color] duration-200 ease-suave active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 select-none";

interface BotaoProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  /** Roda no clique, também quando o botão é link (`para`) ou download (`baixar`). */
  onClick?: () => void;
  variante?: Variante;
  Icone?: LucideIcon;
  carregando?: boolean;
  /** Rota de destino: renderiza um link com cara de botão. */
  para?: string;
  /** Baixar arquivo: endereço do arquivo e nome com que ele é salvo. */
  baixar?: { href: string; nome: string };
  children: ReactNode;
}

export function Botao({ variante = "primario", Icone, carregando = false, para, baixar, className = "", children, disabled, type, onClick, ...resto }: BotaoProps) {
  const classe = `${BASE} ${VARIANTES[variante]} ${className}`;
  const conteudo = (
    <>
      {carregando ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : (
        Icone && <Icone className="size-4" strokeWidth={2} aria-hidden />
      )}
      {children}
    </>
  );
  const desativado = disabled || carregando;
  if (baixar && !desativado) {
    return (
      <a href={baixar.href} download={baixar.nome} className={classe} onClick={onClick}>
        {conteudo}
      </a>
    );
  }
  if (para && !desativado) {
    return (
      <Link to={para} viewTransition className={classe} onClick={onClick}>
        {conteudo}
      </Link>
    );
  }
  return (
    <button type={type ?? "button"} className={classe} disabled={desativado} aria-busy={carregando || undefined} onClick={onClick} {...resto}>
      {conteudo}
    </button>
  );
}
