/**
 * Editor de uma esquadria na revisão. Cada campo mostra o selo, de onde veio
 * (botão "pág. N" leva o visor até lá) ou a base da estimativa, e permite
 * corrigir ou confirmar. Salva ao sair do campo.
 */
import { Check, CheckCheck, ClipboardCopy, Crop, Image as IconeImagem, Lightbulb, MinusCircle, PlusCircle, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Selo } from "../../components/Selo";
import { useAviso } from "../../components/ui/Avisos";
import { DesenhoModelo } from "../../components/DesenhoModelo";
import { Miniatura } from "../../components/Miniatura";
import { Botao } from "../../components/ui/Botao";
import { precisaConferir } from "../../lib/dominio/consistencia";
import { textoParaWVetro } from "../../lib/relacao/exportar";
import { CLASSE_ENTRADA, CLASSE_ENTRADA_COMPACTA } from "../../components/ui/Campo";
import { ROTULO_TIPO, TIPOS, type Campo, type Esquadria, type Medida, type Origem } from "../../lib/dominio/tipos";
import { mm, ROTULO_SUPREMA } from "../../lib/formatos";

const REFERENCIAS: [Medida["referencia"], string][] = [
  ["vao", "Vão"],
  ["esquadria", "Esquadria"],
  ["nao_informado", "Não informado"],
];
import type { ConfigSuprema } from "../../lib/regras/configSuprema";
import { aceitarCampo, confirmarItem, editarCampo, type CampoEditavel } from "./edicao";

interface EditorItemProps {
  item: Esquadria;
  suprema: ConfigSuprema;
  aoSalvar: (novo: Esquadria) => void;
  /** Mudança grande de uma vez (confirmar tudo, descartar recorte): salva e oferece Desfazer. */
  aoSalvarComDesfazer: (novo: Esquadria, texto: string) => void;
  aoFocarOrigem: (origem: Origem, trecho?: string) => void;
  aoAjustarRecorte: () => void;
  aoAlternarRelacao: () => void;
  aoRemover: () => void;
}

const ENTRADA = CLASSE_ENTRADA_COMPACTA;

/** Linha de explicação do campo: origem clicável, base da estimativa ou motivo. */
function Explicacao({ c, aoFocarOrigem, formatarFaixa }: { c: Campo<unknown>; aoFocarOrigem: EditorItemProps["aoFocarOrigem"]; formatarFaixa?: (f: [unknown, unknown]) => string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-suave">
      {c.origem && (
        <button
          type="button"
          onClick={() => aoFocarOrigem(c.origem!, c.origem!.trecho)}
          className="relative rounded font-medium text-destaque underline decoration-1 underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 hover:decoration-2"
        >
          pág. {c.origem.pagina}
        </button>
      )}
      {c.origem?.trecho && !c.manual && <span className="truncate">“{c.origem.trecho}”</span>}
      {c.base && <span>{c.base}</span>}
      {c.faixa && formatarFaixa && <span className="font-medium text-estimado">Faixa: {formatarFaixa(c.faixa)}</span>}
    </p>
  );
}

/** Caixa de um campo: rótulo, selo, controle e explicação. */
function Grupo({ rotulo, c, children, aoAceitar, aoFocarOrigem, formatarFaixa, largo = false }: {
  rotulo: string;
  c: Campo<unknown>;
  children: ReactNode;
  aoAceitar: () => void;
  aoFocarOrigem: EditorItemProps["aoFocarOrigem"];
  formatarFaixa?: (f: [unknown, unknown]) => string;
  largo?: boolean;
}) {
  return (
    <fieldset className={`flex min-w-0 flex-col gap-1.5 ${largo ? "sm:col-span-2" : ""}`}>
      <legend className="sr-only">{rotulo}</legend>
      <div className="flex min-h-6 flex-wrap items-center gap-2">
        <span className="mr-auto text-xs font-semibold tracking-wide text-suave" aria-hidden>
          {rotulo}
        </span>
        {c.status !== "confirmado" && c.valor !== null && (
          <button type="button" onClick={aoAceitar} className="relative inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium text-destaque after:absolute after:-inset-y-2.5 hover:bg-superficie-2">
            <Check className="size-3.5" aria-hidden /> Confirmar
          </button>
        )}
        <Selo status={c.status} confianca={c.confianca} manual={c.manual} />
      </div>
      {children}
      <Explicacao c={c} aoFocarOrigem={aoFocarOrigem} formatarFaixa={formatarFaixa} />
    </fieldset>
  );
}

export function EditorItem({ item, suprema, aoSalvar, aoSalvarComDesfazer, aoFocarOrigem, aoAjustarRecorte, aoAlternarRelacao, aoRemover }: EditorItemProps) {
  const avisar = useAviso();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaWVetro(item));
      avisar({ texto: `Copiado: ${item.codigo.valor ?? "item"}. Cole no W.Vetro.` });
    } catch {
      avisar({ tipo: "erro", texto: "O navegador bloqueou a cópia. Tente de novo." });
    }
  }

  const salvar = <K extends CampoEditavel>(campo: K, valor: Parameters<typeof editarCampo<K>>[2], motivo?: string) =>
    aoSalvar(editarCampo(item, campo, valor, suprema, motivo));
  const aceitar = (campo: CampoEditavel) => () => aoSalvar(aceitarCampo(item, campo, suprema));
  const grupo = { aoFocarOrigem };

  /** Campo de texto que salva ao sair (só se mudou). */
  const texto = (campo: "codigo" | "ambiente" | "modelo" | "vidro" | "acabamento", rotulo: string, largo = false) => (
    <Grupo rotulo={rotulo} c={item[campo]} aoAceitar={aceitar(campo)} largo={largo} {...grupo}>
      <input
        key={`${item.id}-${campo}-${item[campo].valor}`}
        aria-label={rotulo}
        defaultValue={item[campo].valor ?? ""}
        onBlur={(e) => e.target.value.trim() !== (item[campo].valor ?? "") && salvar(campo, e.target.value.trim() || null)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={ENTRADA}
      />
    </Grupo>
  );

  const medida = item.medida.valor;
  // Item sem medida: a primeira dimensão digitada espera a outra antes de salvar.
  const [rascunho, setRascunho] = useState<Partial<Medida>>({});
  const salvarMedida = (parcial: Partial<Medida>) => {
    const base: Medida = medida ?? { largura: 0, altura: 0, referencia: "nao_informado" };
    const nova = { ...base, ...rascunho, ...parcial };
    if (nova.largura > 0 && nova.altura > 0) {
      setRascunho({});
      salvar("medida", nova);
    } else setRascunho((r) => ({ ...r, ...parcial }));
  };
  const numeroMm = (dim: "largura" | "altura", rotulo: string) => (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-suave">
      {rotulo}
      <input
        key={`${item.id}-${dim}-${medida?.[dim]}`}
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        defaultValue={medida?.[dim] ?? rascunho[dim] ?? ""}
        onBlur={(e) => {
          const n = Math.round(Number(e.target.value));
          if (n > 0 && n !== medida?.[dim]) salvarMedida({ [dim]: n });
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${ENTRADA} tabular-nums`}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-6 border-t border-linha px-4 py-5 transition-[opacity,translate] duration-200 ease-suave starting:-translate-y-1 starting:opacity-0 sm:px-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-xs font-semibold tracking-wide text-suave">Desenho do modelo (vai no PDF)</figcaption>
          {/* flex + size-full: o desenho cabe na caixa (max-h-full não limitava e ele vazava sobre os campos) */}
          <div className="flex h-40 items-center justify-center overflow-hidden rounded-xl bg-white p-2">
            <DesenhoModelo item={item} className="size-full" />
          </div>
        </figure>
        {item.imagem.recorte && (
          <figure className="flex flex-col gap-1.5">
            <figcaption className="text-xs font-semibold tracking-wide text-suave">Recorte do projeto (para conferir)</figcaption>
            <div className="flex h-40 items-center justify-center overflow-hidden rounded-xl bg-white p-2">
              <Miniatura blob={item.imagem.recorte} alt={`Recorte do projeto: ${item.codigo.valor ?? "item"}`} className="size-full object-contain" />
            </div>
          </figure>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {texto("codigo", "Código")}
        {texto("ambiente", "Ambiente")}

        <Grupo rotulo="Tipo" c={item.tipo} aoAceitar={aceitar("tipo")} {...grupo}>
          <select aria-label="Tipo" value={item.tipo.valor ?? ""} onChange={(e) => salvar("tipo", (e.target.value || null) as never)} className={ENTRADA}>
            <option value="">Não identificado</option>
            {TIPOS.map((t) => (
              <option key={t} value={t}>
                {ROTULO_TIPO[t]}
              </option>
            ))}
          </select>
        </Grupo>
        {texto("modelo", "Modelo", true) /* nome do W.Vetro é longo: linha inteira */}

        <Grupo
          rotulo="Medida"
          c={item.medida}
          aoAceitar={aceitar("medida")}
          largo
          formatarFaixa={(f) => {
            const [a, b] = f as [Medida, Medida];
            return `${mm(a.largura)}–${mm(b.largura)} × ${mm(a.altura)}–${mm(b.altura)} mm`;
          }}
          {...grupo}
        >
          {/* Celular: largura e altura lado a lado, "Medida do" embaixo (três numa linha cortava o número) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {numeroMm("largura", "Largura (mm)")}
            {numeroMm("altura", "Altura (mm)")}
            <label className="col-span-2 flex flex-col gap-1 text-xs text-suave sm:col-span-1">
              Medida do
              <select
                value={medida?.referencia ?? "nao_informado"}
                disabled={!medida}
                onChange={(e) => salvarMedida({ referencia: e.target.value as Medida["referencia"] })}
                className={ENTRADA}
              >
                {REFERENCIAS.map(([r, rotulo]) => (
                  <option key={r} value={r}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </Grupo>

        <Grupo rotulo="Quantidade" c={item.quantidade} aoAceitar={aceitar("quantidade")} {...grupo}>
          <input
            key={`${item.id}-qtd-${item.quantidade.valor}`}
            aria-label="Quantidade"
            type="number"
            min={1}
            defaultValue={item.quantidade.valor ?? ""}
            onBlur={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n > 0 && n !== item.quantidade.valor) salvar("quantidade", n);
            }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className={`${ENTRADA} tabular-nums`}
          />
        </Grupo>
        <Grupo rotulo="Material" c={item.material} aoAceitar={aceitar("material")} {...grupo}>
          <select
            aria-label="Material"
            value={item.material.valor ?? ""}
            onChange={(e) => salvar("material", (e.target.value || null) as never, "Material não informado — pode não ser alumínio")}
            className={ENTRADA}
          >
            <option value="">Não informado</option>
            <option value="aluminio">Alumínio</option>
            <option value="outro">Outro material</option>
          </select>
        </Grupo>

        {texto("vidro", "Vidro")}
        {texto("acabamento", "Acabamento")}

        <Grupo rotulo="Persiana integrada" c={item.persiana} aoAceitar={aceitar("persiana")} {...grupo}>
          <select
            aria-label="Persiana integrada"
            value={item.persiana.valor ?? ""}
            onChange={(e) => salvar("persiana", (e.target.value || null) as never, "Não informado no projeto")}
            className={ENTRADA}
          >
            <option value="">Não informado</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </select>
        </Grupo>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-wide text-suave">Linha Suprema</span>
          <p className="text-sm">
            <span className={`font-semibold ${item.suprema.resultado === "atende" ? "text-confirmado" : item.suprema.resultado === "nao_atende" ? "text-conferir" : "text-estimado"}`}>
              {ROTULO_SUPREMA[item.suprema.resultado]}
            </span>
            <span className="text-suave"> — {item.suprema.nota}</span>
          </p>
          {item.suprema.sugestao && (
            <p className="flex items-start gap-2 rounded-xl bg-estimado-fundo px-3 py-2 text-sm text-estimado">
              <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
              {item.suprema.sugestao}
            </p>
          )}
        </div>

        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-semibold tracking-wide text-suave">Observações para o W.Vetro</span>
          <textarea
            key={`${item.id}-obs-${item.observacoesWVetro}`}
            defaultValue={item.observacoesWVetro}
            rows={2}
            onBlur={(e) => e.target.value !== item.observacoesWVetro && aoSalvar({ ...item, observacoesWVetro: e.target.value, editadoPorPessoa: true })}
            className={`${CLASSE_ENTRADA} min-h-20 py-2.5 text-sm`}
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-linha pt-4">
        {precisaConferir(item) && (
          <Botao Icone={CheckCheck} onClick={() => aoSalvarComDesfazer(confirmarItem(item, suprema), `${item.codigo.valor ?? "Item"} confirmado.`)} title="Aceita todas as estimativas deste item">
            Confirmar item
          </Botao>
        )}
        <Botao variante="secundario" Icone={ClipboardCopy} onClick={copiar}>
          Copiar para o W.Vetro
        </Botao>
        <Botao variante="secundario" Icone={item.incluido ? MinusCircle : PlusCircle} onClick={aoAlternarRelacao}>
          {item.incluido ? "Tirar da relação" : "Pôr na relação"}
        </Botao>
        <Botao variante="secundario" Icone={Crop} onClick={aoAjustarRecorte}>
          {item.imagem.tipo === "projeto" ? "Ajustar recorte" : "Recortar do projeto"}
        </Botao>
        {item.imagem.tipo === "projeto" && (
          <Botao variante="fantasma" Icone={IconeImagem} onClick={() => aoSalvarComDesfazer({ ...item, imagem: { tipo: "ilustrativa" }, editadoPorPessoa: true }, "Recorte descartado.")}>
            Descartar recorte
          </Botao>
        )}
        <Botao variante="perigo" Icone={Trash2} onClick={aoRemover} className="sm:ml-auto">
          Remover item
        </Botao>
      </div>
    </div>
  );
}
