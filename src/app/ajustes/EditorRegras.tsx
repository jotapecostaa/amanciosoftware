/**
 * Editor das regras da linha Suprema. Cada regra tem tipo, limites em mm,
 * fonte e data. Só regra marcada como confiável (catálogo atual do fornecedor)
 * permite "atende"/"não atende"; as outras deixam o resultado em "avaliar".
 * Salvar reavalia todos os itens já analisados.
 */
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Botao } from "../../components/ui/Botao";
import { CLASSE_ENTRADA } from "../../components/ui/Campo";
import { REGRAS_SUPREMA } from "../../data/regrasSuprema";
import { banco } from "../../lib/db/banco";
import { gravarAjuste } from "../../lib/db/repositorio";
import { ROTULO_TIPO, TIPOS, type Tipo } from "../../lib/dominio/tipos";
import { avaliarSuprema, type RegraSuprema } from "../../lib/regras/suprema";

const ENTRADA = `${CLASSE_ENTRADA} min-h-10 text-sm`;

/** Grava as regras e reavalia a Suprema de todos os itens salvos. */
async function salvarRegras(regras: RegraSuprema[]) {
  await gravarAjuste("regras.suprema", regras);
  await banco.itens.toCollection().modify((e) => {
    e.suprema = avaliarSuprema(e, regras);
  });
}

const numeroOuNada = (v: string) => (v.trim() === "" ? undefined : Math.max(0, Math.round(Number(v))) || undefined);

export function EditorRegras({ inicial }: { inicial: RegraSuprema[] }) {
  const [regras, setRegras] = useState(inicial);

  const mudar = (i: number, parcial: Partial<RegraSuprema>, gravar = false) => {
    const nova = regras.map((r, j) => (j === i ? { ...r, ...parcial } : r));
    setRegras(nova);
    if (gravar) void salvarRegras(nova);
  };
  const gravarTudo = (lista = regras) => void salvarRegras(lista);

  return (
    <div className="flex flex-col gap-3">
      {regras.map((r, i) => (
        <fieldset key={r.id} className="grid items-end gap-3 rounded-cartao border border-linha bg-superficie p-4 sm:grid-cols-6">
          <legend className="sr-only">Regra {i + 1}</legend>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Tipo
            <select value={r.tipo} onChange={(e) => mudar(i, { tipo: e.target.value as Tipo }, true)} className={ENTRADA}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-4">
            Descrição
            <input value={r.descricao} onChange={(e) => mudar(i, { descricao: e.target.value })} onBlur={() => gravarTudo()} className={ENTRADA} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave">
            Largura máx. (mm)
            <input type="number" min={0} value={r.larguraMax ?? ""} onChange={(e) => mudar(i, { larguraMax: numeroOuNada(e.target.value) })} onBlur={() => gravarTudo()} className={`${ENTRADA} tabular-nums`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave">
            Altura máx. (mm)
            <input type="number" min={0} value={r.alturaMax ?? ""} onChange={(e) => mudar(i, { alturaMax: numeroOuNada(e.target.value) })} onBlur={() => gravarTudo()} className={`${ENTRADA} tabular-nums`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Fonte
            <input value={r.fonte} onChange={(e) => mudar(i, { fonte: e.target.value })} onBlur={() => gravarTudo()} className={ENTRADA} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Data
            <input type="date" value={r.data} onChange={(e) => mudar(i, { data: e.target.value }, true)} className={ENTRADA} />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-4">
            <input type="checkbox" checked={r.confiavel} onChange={(e) => mudar(i, { confiavel: e.target.checked }, true)} className="size-4" />
            Fonte confiável (catálogo técnico atual do fornecedor)
          </label>
          <div className="flex justify-end sm:col-span-2">
            <Botao
              variante="fantasma"
              Icone={Trash2}
              onClick={() => {
                const lista = regras.filter((_, j) => j !== i);
                setRegras(lista);
                gravarTudo(lista);
              }}
            >
              Remover
            </Botao>
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        <Botao
          variante="secundario"
          Icone={Plus}
          onClick={() => {
            const lista = [...regras, { id: crypto.randomUUID(), tipo: "janela" as Tipo, descricao: "", fonte: "", data: new Date().toISOString().slice(0, 10), confiavel: false }];
            setRegras(lista);
            gravarTudo(lista);
          }}
        >
          Adicionar regra
        </Botao>
        <Botao
          variante="fantasma"
          Icone={RotateCcw}
          onClick={() => {
            setRegras(REGRAS_SUPREMA);
            gravarTudo(REGRAS_SUPREMA);
          }}
        >
          Restaurar padrão
        </Botao>
      </div>
    </div>
  );
}
