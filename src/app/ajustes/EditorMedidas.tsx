/**
 * Editor da tabela de medidas típicas por tipo e ambiente (mm):
 * - altura padrão: entra com a largura medida pela escala da planta (IA ou régua);
 * - faixas: estimativa grosseira, só quando o projeto não dá cota nem escala.
 */
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Botao } from "../../components/ui/Botao";
import { CLASSE_ENTRADA_COMPACTA } from "../../components/ui/Campo";
import { MEDIDAS_TIPICAS } from "../../data/medidasTipicas";
import { gravarAjuste } from "../../lib/db/repositorio";
import { ROTULO_TIPO, TIPOS, type Tipo } from "../../lib/dominio/tipos";
import { alturaPadraoDe, type MedidaTipica } from "../../lib/regras/estimativa";

const ENTRADA = `${CLASSE_ENTRADA_COMPACTA} tabular-nums`;
const salvar = (lista: MedidaTipica[]) => void gravarAjuste("regras.medidas", lista);

export function EditorMedidas({ inicial }: { inicial: MedidaTipica[] }) {
  const [medidas, setMedidas] = useState(inicial);

  const mudar = (i: number, parcial: Partial<MedidaTipica>, gravar = false) => {
    const lista = medidas.map((m, j) => (j === i ? { ...m, ...parcial } : m));
    setMedidas(lista);
    if (gravar) salvar(lista);
  };
  const faixa = (i: number, eixo: "largura" | "altura", ponta: 0 | 1, rotulo: string) => (
    <label className="flex flex-col gap-1 text-xs text-suave">
      {rotulo}
      <input
        type="number"
        min={0}
        value={medidas[i]![eixo][ponta]}
        onChange={(e) => {
          const nova = [...medidas[i]![eixo]] as [number, number];
          nova[ponta] = Math.max(0, Math.round(Number(e.target.value)));
          mudar(i, { [eixo]: nova });
        }}
        onBlur={() => salvar(medidas)}
        className={ENTRADA}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-3">
      {medidas.map((m, i) => (
        <fieldset key={i} className="grid grid-cols-2 gap-3 rounded-cartao border border-linha bg-superficie p-4 items-end sm:grid-cols-4 xl:grid-cols-[minmax(9rem,1.6fr)_minmax(6rem,1.2fr)_minmax(6rem,1.1fr)_repeat(4,minmax(5rem,1fr))_auto]">
          <legend className="sr-only">Medida típica {i + 1}</legend>
          <label className="flex flex-col gap-1 text-xs text-suave">
            Tipo
            <select value={m.tipo} onChange={(e) => mudar(i, { tipo: e.target.value as Tipo }, true)} className={ENTRADA}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave">
            Ambiente
            <input value={m.ambiente ?? ""} placeholder="qualquer" onChange={(e) => mudar(i, { ambiente: e.target.value || undefined })} onBlur={() => salvar(medidas)} className={ENTRADA} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-texto">
            Altura padrão
            <input
              type="number"
              min={0}
              value={m.alturaPadrao ?? ""}
              placeholder={String(alturaPadraoDe({ ...m, alturaPadrao: undefined }))}
              // Apagado = sem altura padrão (usa o meio da faixa), nunca 0 mm.
              onChange={(e) => mudar(i, { alturaPadrao: Math.round(Number(e.target.value)) > 0 ? Math.round(Number(e.target.value)) : undefined })}
              onBlur={() => salvar(medidas)}
              className={ENTRADA}
            />
          </label>
          {faixa(i, "largura", 0, "Largura mín.")}
          {faixa(i, "largura", 1, "Largura máx.")}
          {faixa(i, "altura", 0, "Altura mín.")}
          {faixa(i, "altura", 1, "Altura máx.")}
          <div className="col-span-2 flex items-end justify-end xl:col-span-1">
            <button
              type="button"
              aria-label="Remover medida típica"
              onClick={() => {
                const lista = medidas.filter((_, j) => j !== i);
                setMedidas(lista);
                salvar(lista);
              }}
              className="grid size-10 place-items-center rounded-full text-suave hover:bg-conferir-fundo hover:text-conferir"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        <Botao
          variante="secundario"
          Icone={Plus}
          onClick={() => {
            const lista: MedidaTipica[] = [...medidas, { tipo: "janela", largura: [1000, 1200], altura: [1000, 1200], alturaPadrao: 1200 }];
            setMedidas(lista);
            salvar(lista);
          }}
        >
          Adicionar medida
        </Botao>
        <Botao
          variante="fantasma"
          Icone={RotateCcw}
          onClick={() => {
            setMedidas(MEDIDAS_TIPICAS);
            salvar(MEDIDAS_TIPICAS);
          }}
        >
          Restaurar padrão
        </Botao>
      </div>
    </div>
  );
}
