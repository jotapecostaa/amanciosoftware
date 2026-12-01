/**
 * O mascote do Deca (arte da Amancio): o rosto vira ícone (botão do topo, falas do
 * chat) e o corpo inteiro dá as boas-vindas quando a conversa está vazia.
 * Imagens sem fundo em src/assets/deca (WebP, geradas da arte original).
 */
import corpo from "../../assets/deca/deca-corpo.webp";
import rosto from "../../assets/deca/deca-rosto.webp";

/** Rosto redondo do Deca. Decorativo: o nome vem sempre escrito ao lado. */
export function RostoDeca({ className = "size-8" }: { className?: string }) {
  return <img src={rosto} alt="" aria-hidden width={96} height={96} draggable={false} className={`shrink-0 rounded-full bg-superficie-2 object-cover ring-1 ring-linha ${className}`} />;
}

/** Corpo inteiro, acenando (entra subindo de leve; parado com movimento reduzido). */
export function CorpoDeca({ className = "size-28" }: { className?: string }) {
  return (
    <img
      src={corpo}
      alt="Deca, o mascote, acenando"
      width={360}
      height={360}
      draggable={false}
      className={`object-contain drop-shadow-[0_12px_24px_rgb(0_0_0/0.45)] transition-[opacity,translate] duration-500 ease-suave starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none ${className}`}
    />
  );
}
