/**
 * Arquivos escolhidos na tela Novo: valida cada um, renderiza as páginas
 * (miniaturas aparecem conforme ficam prontas) e guarda o erro por arquivo,
 * sem travar os outros.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { imagemDeFoto } from "../../lib/pdf/imagem";
import type { PaginaRenderizada } from "../../lib/pdf/renderizar";
import { tipoDoArquivo, validarArquivo } from "./validarArquivo";

export interface ArquivoSelecionado {
  id: string;
  arquivo: File;
  tipo: string;
  estado: "lendo" | "pronto" | "erro";
  erro?: string;
  paginas: PaginaRenderizada[];
}

export function useArquivos() {
  const [arquivos, setArquivos] = useState<ArquivoSelecionado[]>([]);
  const removidos = useRef(new Set<string>());
  /** Saiu da tela: para de renderizar as páginas (não gasta o computador à toa). */
  const saiu = useRef(false);

  const atualizar = useCallback((id: string, mudar: (a: ArquivoSelecionado) => ArquivoSelecionado) => {
    setArquivos((lista) => lista.map((a) => (a.id === id ? mudar(a) : a)));
  }, []);

  const ler = useCallback(
    async (sel: ArquivoSelecionado) => {
      try {
        if (sel.tipo === "application/pdf") {
          // Carrega o pdfjs só quando há PDF (deixa a primeira tela leve).
          const { renderizarPaginas } = await import("../../lib/pdf/renderizar");
          for await (const pagina of renderizarPaginas(sel.arquivo)) {
            if (saiu.current || removidos.current.has(sel.id)) return;
            atualizar(sel.id, (a) => ({ ...a, paginas: [...a.paginas, pagina] }));
          }
        } else {
          const foto = await imagemDeFoto(sel.arquivo);
          atualizar(sel.id, (a) => ({ ...a, paginas: [{ numero: 1, ...foto }] }));
        }
        atualizar(sel.id, (a) => ({ ...a, estado: "pronto" }));
      } catch (e) {
        console.error(e);
        atualizar(sel.id, (a) => ({ ...a, estado: "erro", erro: "Não foi possível abrir este arquivo. Ele pode estar protegido por senha ou corrompido." }));
      }
    },
    [atualizar],
  );

  const adicionar = useCallback(
    (novos: File[]) => {
      const selecionados = novos.map((arquivo): ArquivoSelecionado => {
        const validacao = validarArquivo(arquivo);
        return {
          id: crypto.randomUUID(),
          arquivo,
          tipo: tipoDoArquivo(arquivo),
          estado: validacao.ok ? "lendo" : "erro",
          erro: validacao.ok ? undefined : validacao.motivo,
          paginas: [],
        };
      });
      setArquivos((lista) => [...lista, ...selecionados]);
      for (const s of selecionados) if (s.estado === "lendo") void ler(s);
    },
    [ler],
  );

  const remover = useCallback((id: string) => {
    removidos.current.add(id);
    setArquivos((lista) => lista.filter((a) => a.id !== id));
  }, []);

  // Arquivos vindos da tela inicial (arrastados no topo) chegam pelo estado da navegação.
  const recebidos = useRef(false);
  const receberIniciais = useCallback(
    (iniciais: File[] | undefined) => {
      if (recebidos.current || !iniciais?.length) return;
      recebidos.current = true;
      adicionar(iniciais);
    },
    [adicionar],
  );

  useEffect(() => {
    saiu.current = false;
    const lista = removidos.current;
    return () => {
      saiu.current = true;
      lista.clear();
    };
  }, []);

  const validos = arquivos.filter((a) => a.estado !== "erro");
  return {
    arquivos,
    adicionar,
    remover,
    receberIniciais,
    validos,
    lendo: arquivos.some((a) => a.estado === "lendo"),
    prontos: validos.length > 0 && validos.every((a) => a.estado === "pronto"),
  };
}
