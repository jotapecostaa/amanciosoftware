/**
 * Desenho do modelo no estilo do W.Vetro (o mesmo que vai no PDF), feito a partir
 * do nome do modelo e da medida. Muda na hora quando a pessoa corrige o modelo.
 * `decorativa`: ao lado do nome escrito (lista), sem texto alternativo repetido.
 */
import { useMemo } from "react";
import { desenhoDoItem, urlDoDesenho } from "../lib/desenho/desenho";
import { modeloWVetro } from "../lib/dominio/modeloWVetro";
import type { Esquadria } from "../lib/dominio/tipos";

export function DesenhoModelo({ item, className = "", decorativa = false }: { item: Esquadria; className?: string; decorativa?: boolean }) {
  const url = useMemo(() => urlDoDesenho(desenhoDoItem(item)), [item]);
  return (
    <img
      src={url}
      alt={decorativa ? "" : `Desenho do modelo: ${modeloWVetro(item)}`}
      aria-hidden={decorativa || undefined}
      className={`object-contain ${className}`}
      decoding="async"
    />
  );
}
