/**
 * Editor da avaliação Suprema: pressão de ensaio da obra e regras.
 * Regra de diagrama (curvas do catálogo) mostra perfis e página; regra de
 * limite fixo tem largura/altura máximas editáveis. Só regra confiável permite
 * "atende"/"não atende"; as outras deixam em "avaliar".
 * Salvar reavalia todos os itens já analisados.
 */
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Botao } from "../../components/ui/Botao";
import { CLASSE_ENTRADA_COMPACTA } from "../../components/ui/Campo";
import { REGRAS_SUPREMA } from "../../data/regrasSuprema";
import { banco } from "../../lib/db/banco";
import { gravarAjuste } from "../../lib/db/repositorio";
import { ROTULO_TIPO, TIPOS, type Tipo } from "../../lib/dominio/tipos";
import {
  AJUSTE_PRESSAO,
  AJUSTE_REGRAS_SUPREMA,
  PRESSOES,
  type ConfigSuprema,
} from "../../lib/regras/configSuprema";
import { avaliarSuprema, type RegraSuprema } from "../../lib/regras/suprema";

const ENTRADA = CLASSE_ENTRADA_COMPACTA;

/** Grava regras e pressão e reavalia a Suprema de todos os itens salvos. */
async function salvarConfig({ regras, pressao }: ConfigSuprema) {
  await gravarAjuste(AJUSTE_REGRAS_SUPREMA, regras);
  await gravarAjuste(AJUSTE_PRESSAO, pressao);
  await banco.itens.toCollection().modify((e) => {
    e.suprema = avaliarSuprema(e, regras, pressao);
  });
}

const numeroOuNada = (v: string) =>
  v.trim() === "" ? undefined : Math.max(0, Math.round(Number(v))) || undefined;

export function EditorRegras({ inicial }: { inicial: ConfigSuprema }) {
  const [regras, setRegras] = useState(inicial.regras);
  const [pressao, setPressao] = useState(inicial.pressao);

  const mudar = (i: number, parcial: Partial<RegraSuprema>, gravar = false) => {
    const nova = regras.map((r, j) => (j === i ? { ...r, ...parcial } : r));
    setRegras(nova);
    if (gravar) void salvarConfig({ regras: nova, pressao });
  };
  const gravarTudo = (lista = regras) =>
    void salvarConfig({ regras: lista, pressao });

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 rounded-cartao border border-linha bg-superficie p-4 text-sm font-medium">
        Pressão de ensaio da obra
        <select
          value={pressao}
          onChange={(e) => {
            const nova = Number(e.target.value);
            setPressao(nova);
            void salvarConfig({ regras, pressao: nova });
          }}
          className={`${ENTRADA} max-w-xs`}
        >
          {PRESSOES.map((p) => (
            <option key={p} value={p}>
              {p} kg/m²
            </option>
          ))}
        </select>
        <span className="text-xs font-normal text-suave">
          Depende da região, da altura da obra e do terreno (NBR 10821). A nota
          de cada item diz até que pressão ele aguenta.
        </span>
      </label>
      {regras.map((r, i) => (
        <fieldset
          key={r.id}
          className="grid items-end gap-3 rounded-cartao border border-linha bg-superficie p-4 sm:grid-cols-6"
        >
          <legend className="sr-only">Regra {i + 1}</legend>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Tipo
            <select
              value={r.tipo}
              onChange={(e) => mudar(i, { tipo: e.target.value as Tipo }, true)}
              className={ENTRADA}
            >
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-4">
            Descrição
            <input
              value={r.descricao}
              onChange={(e) => mudar(i, { descricao: e.target.value })}
              onBlur={() => gravarTudo()}
              className={ENTRADA}
            />
          </label>
          {r.curvas?.length ? (
            <p className="text-sm sm:col-span-2">
              <span className="font-medium">Diagrama do catálogo</span>
              <span className="block text-xs text-suave">
                {r.perfis ? `${r.perfis} · ` : ""}
                {r.folhas ? `${r.folhas.join(" ou ")} folha(s) · ` : ""}
                {r.curvas.map((c) => c.pressao).join(", ")} kg/m²
                {r.pagina ? ` · pág. ${r.pagina}` : ""}
              </span>
            </p>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-xs text-suave">
                Largura máx. (mm)
                <input
                  type="number"
                  min={0}
                  value={r.larguraMax ?? ""}
                  onChange={(e) =>
                    mudar(i, { larguraMax: numeroOuNada(e.target.value) })
                  }
                  onBlur={() => gravarTudo()}
                  className={`${ENTRADA} tabular-nums`}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-suave">
                Altura máx. (mm)
                <input
                  type="number"
                  min={0}
                  value={r.alturaMax ?? ""}
                  onChange={(e) =>
                    mudar(i, { alturaMax: numeroOuNada(e.target.value) })
                  }
                  onBlur={() => gravarTudo()}
                  className={`${ENTRADA} tabular-nums`}
                />
              </label>
            </>
          )}
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Fonte
            <input
              value={r.fonte}
              onChange={(e) => mudar(i, { fonte: e.target.value })}
              onBlur={() => gravarTudo()}
              className={ENTRADA}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-suave sm:col-span-2">
            Data
            <input
              type="date"
              value={r.data}
              onChange={(e) => mudar(i, { data: e.target.value }, true)}
              className={ENTRADA}
            />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-4">
            <input
              type="checkbox"
              checked={r.confiavel}
              onChange={(e) => mudar(i, { confiavel: e.target.checked }, true)}
              className="size-4"
            />
            Fonte confiável (catálogo técnico oficial)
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
            const lista = [
              ...regras,
              {
                id: crypto.randomUUID(),
                tipo: "janela" as Tipo,
                descricao: "",
                fonte: "",
                data: new Date().toISOString().slice(0, 10),
                confiavel: false,
              },
            ];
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
