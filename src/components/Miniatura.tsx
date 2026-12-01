/**
 * Mostra uma imagem guardada como Blob (página, recorte).
 *
 * O endereço temporário da imagem é criado quando o <img> entra na tela e
 * liberado quando sai (ref com limpeza, recurso do React 19), sem estado extra.
 */
import { useCallback, type ImgHTMLAttributes } from "react";

interface MiniaturaProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  blob: Blob;
  alt: string;
}

export function Miniatura({ blob, alt, className = "", ...resto }: MiniaturaProps) {
  const ligar = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return;
      const url = URL.createObjectURL(blob);
      img.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [blob],
  );
  return <img ref={ligar} alt={alt} className={className} decoding="async" {...resto} />;
}
