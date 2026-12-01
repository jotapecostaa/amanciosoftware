/**
 * Lista das esquadrias na revisão. Cada linha é um botão (abre o editor);
 * a linha selecionada fica marcada (aria-current) e o editor abre logo abaixo.
 */
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Selo } from "../../components/Selo";
import { Miniatura } from "../../components/Miniatura";
import { IlustracaoTipo } from "../../components/ilustracoes/IlustracaoTipo";
import { CAMPOS_COM_SELO, ROTULO_TIPO, type Esquadria } from "../../lib/dominio/tipos";
import { formatarMedida, ROTULO_REFERENCIA } from "../../lib/formatos";

const ROTULO_SUPREMA = { atende: "Suprema: atende", nao_atende: "Suprema: não atende", avaliar: "Suprema: avaliar" } as const;

/** Selo-resumo do item: o pior status entre os campos. */
function SeloResumo({ e }: { e: Esquadria }) {
  const conferir = CAMPOS_COM_SELO.filter((c) => e[c].status === "conferir").length;
  const estimados = CAMPOS_COM_SELO.filter((c) => e[c].status === "estimado").length;
  if (conferir) return <Selo status="conferir" />;
  if (estimados) return <Selo status="estimado" />;
  return <Selo status="confirmado" />;
}

function LinhaItem({ e, selecionado, aberto, aoClicar, editor }: { e: Esquadria; selecionado: boolean; aberto: boolean; aoClicar: () => void; editor: ReactNode }) {
  const medida = e.medida.valor;
  return (
    <li
      id={`item-${e.id}`}
      className={`overflow-hidden rounded-cartao border bg-superficie transition-[border-color,box-shadow] duration-200 ease-suave ${
        selecionado ? "border-destaque shadow-cartao" : "border-linha"
      }`}
    >
      <button
        type="button"
        onClick={aoClicar}
        aria-current={selecionado ? "true" : undefined}
        aria-expanded={aberto}
        className={`grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left sm:grid-cols-[4rem_minmax(0,1fr)_minmax(0,14rem)_auto] ${e.incluido ? "" : "opacity-60"}`}
      >
        <span className="row-span-2 grid aspect-square place-items-center overflow-hidden rounded-lg border border-linha bg-white sm:row-span-1">
          {e.imagem.recorte ? (
            <Miniatura blob={e.imagem.recorte} alt="" className="size-full object-contain" />
          ) : (
            <IlustracaoTipo tipo={e.tipo.valor ?? "outro"} decorativa className="size-4/5 text-tinta" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">
            {e.codigo.valor ?? "Sem código"}
            <span className="font-normal text-suave"> · {e.ambiente.valor ?? "ambiente a conferir"}</span>
          </span>
          <span className="block truncate text-sm text-suave">
            {e.modelo.valor ?? (e.tipo.valor ? ROTULO_TIPO[e.tipo.valor] : "Tipo a conferir")}
            {e.quantidade.valor ? ` · ${e.quantidade.valor} un.` : ""}
          </span>
        </span>
        <span className="col-start-2 text-sm tabular-nums sm:col-start-auto">
          {medida ? formatarMedida(medida) : <span className="text-suave">Medida a conferir</span>}
          {medida && <span className="block text-xs text-suave">{ROTULO_REFERENCIA[medida.referencia]}</span>}
        </span>
        <span className="col-start-3 row-span-2 row-start-1 flex flex-col items-end gap-1.5 sm:col-start-auto sm:row-span-1 sm:row-start-auto">
          {e.incluido ? <SeloResumo e={e} /> : <span className="rounded-full bg-superficie-2 px-2 py-0.5 text-xs font-medium">Fora da relação</span>}
          <span className="hidden text-xs text-suave sm:block">{ROTULO_SUPREMA[e.suprema.resultado]}</span>
          <ChevronDown className={`size-4 text-suave transition-transform duration-200 ease-suave ${aberto ? "rotate-180" : ""}`} aria-hidden />
        </span>
      </button>
      {aberto && editor}
    </li>
  );
}

interface ListaItensProps {
  itens: Esquadria[];
  selecionadoId: string | null;
  aberto: boolean;
  aoClicar: (id: string) => void;
  editor: (e: Esquadria) => ReactNode;
}

export function ListaItens({ itens, selecionadoId, aberto, aoClicar, editor }: ListaItensProps) {
  return (
    <ul className="flex flex-col gap-2">
      {itens.map((e) => (
        <LinhaItem
          key={e.id}
          e={e}
          selecionado={e.id === selecionadoId}
          aberto={aberto && e.id === selecionadoId}
          aoClicar={() => aoClicar(e.id)}
          editor={editor(e)}
        />
      ))}
    </ul>
  );
}
