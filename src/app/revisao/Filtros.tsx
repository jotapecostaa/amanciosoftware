/**
 * Barra da revisão: categorias na relação (tira/põe o tipo inteiro), vista
 * (todos, para conferir, fora da relação) e busca por código ou ambiente.
 */
import { Search } from "lucide-react";
import { Chip } from "../../components/ui/Chip";
import { CLASSE_ENTRADA } from "../../components/ui/Campo";
import { ROTULO_TIPO, TIPOS, type Esquadria, type Tipo } from "../../lib/dominio/tipos";
import { precisaConferir, type FiltroRevisao, type Vista } from "./filtrar";

interface FiltrosProps {
  itens: Esquadria[];
  filtro: FiltroRevisao;
  aoMudarFiltro: (f: FiltroRevisao) => void;
  aoAlternarCategoria: (tipo: Tipo, incluir: boolean) => void;
}

export function Filtros({ itens, filtro, aoMudarFiltro, aoAlternarCategoria }: FiltrosProps) {
  const tipos = TIPOS.filter((t) => itens.some((e) => e.tipo.valor === t));
  const vistas: { id: Vista; rotulo: string; n: number }[] = [
    { id: "todos", rotulo: "Todos", n: itens.length },
    { id: "conferir", rotulo: "Para conferir", n: itens.filter(precisaConferir).length },
    { id: "fora", rotulo: "Fora da relação", n: itens.filter((e) => !e.incluido).length },
  ];

  return (
    <div className="flex flex-col gap-4">
      {tipos.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-suave">Na relação</span>
          <div className="flex flex-wrap gap-2">
            {tipos.map((t) => {
              const doTipo = itens.filter((e) => e.tipo.valor === t);
              const ativo = doTipo.some((e) => e.incluido);
              return (
                <Chip key={t} ativo={ativo} aoAlternar={() => aoAlternarCategoria(t, !ativo)} contagem={doTipo.length}>
                  {ROTULO_TIPO[t]}
                </Chip>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex rounded-full border border-linha bg-superficie p-1" role="group" aria-label="Mostrar">
          {vistas.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={filtro.vista === v.id}
              onClick={() => aoMudarFiltro({ ...filtro, vista: v.id })}
              className={`min-h-11 flex-1 rounded-full px-2 text-sm leading-tight font-medium transition-colors duration-150 sm:min-h-9 sm:flex-none sm:px-3 sm:whitespace-nowrap ${
                filtro.vista === v.id ? "bg-superficie-2 text-texto" : "text-suave hover:text-texto"
              }`}
            >
              {v.rotulo} <span className="tabular-nums opacity-70">{v.n}</span>
            </button>
          ))}
        </div>
        <label className="relative flex-1">
          <span className="sr-only">Buscar por código ou ambiente</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-suave" aria-hidden />
          <input
            type="search"
            value={filtro.busca}
            onChange={(e) => aoMudarFiltro({ ...filtro, busca: e.target.value })}
            placeholder="Buscar código ou ambiente"
            className={`${CLASSE_ENTRADA} min-h-11 pl-10 text-sm`}
          />
        </label>
      </div>
    </div>
  );
}
