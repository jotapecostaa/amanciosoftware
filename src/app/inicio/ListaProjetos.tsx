/**
 * Lista dos projetos salvos neste computador, do mais recente para o mais antigo.
 * Cada linha abre a etapa certa (análise ou revisão). Excluir pede confirmação.
 */
import { ChevronRight, FolderOpen, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Vazio } from "../../components/ui/Vazio";
import { DialogoConfirmar } from "../../components/ui/Dialogo";
import { banco } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import type { Projeto } from "../../lib/dominio/tipos";
import { ROTULO_ETAPA, formatarData, plural } from "../../lib/formatos";

const destino = (p: Projeto) => `/projeto/${p.id}/${p.etapa === "enviado" || p.etapa === "analisando" ? "analise" : "revisao"}`;

function LinhaProjeto({ projeto, aoExcluir }: { projeto: Projeto; aoExcluir: () => void }) {
  const itens = useConsulta(() => banco.itens.where("projetoId").equals(projeto.id).filter((e) => e.incluido).count(), [projeto.id]);
  return (
    <li className="group relative flex items-center gap-4 border-b border-linha px-2 py-4 last:border-b-0 sm:px-4">
      <div className="min-w-0 flex-1">
        <Link to={destino(projeto)} className="font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
          {projeto.cliente}
        </Link>
        <p className="mt-0.5 truncate text-sm text-suave">
          Orçamento {projeto.numeroOrcamento} · {formatarData(projeto.criadoEm)} · {plural(projeto.arquivos.length, "arquivo")}
        </p>
      </div>
      <span className="hidden text-sm tabular-nums text-suave sm:inline">{itens === undefined ? "" : plural(itens, "esquadria")}</span>
      <span className="hidden rounded-full bg-superficie-2 px-2.5 py-1 text-xs font-medium sm:inline">{ROTULO_ETAPA[projeto.etapa]}</span>
      <button
        type="button"
        onClick={aoExcluir}
        aria-label={`Excluir projeto de ${projeto.cliente}`}
        className="relative z-10 grid size-11 place-items-center rounded-full text-suave opacity-100 transition-[opacity,color,background-color] hover:bg-conferir-fundo hover:text-conferir focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
      <ChevronRight className="size-4 shrink-0 text-suave transition-transform duration-200 ease-suave group-hover:translate-x-0.5" aria-hidden />
    </li>
  );
}

export function ListaProjetos() {
  const projetos = useConsulta(() => repo.listarProjetos(), []);
  const [excluindo, setExcluindo] = useState<Projeto | null>(null);

  if (projetos === undefined) return <div className="h-40 animate-pulse rounded-cartao bg-superficie-2" aria-label="Carregando projetos" />;
  if (projetos.length === 0) {
    return (
      <Vazio
        Icone={FolderOpen}
        titulo="Nenhum projeto ainda"
        texto="Envie o PDF ou as fotos do projeto. Os projetos ficam salvos neste computador."
      />
    );
  }

  return (
    <>
      <ul className="rounded-cartao border border-linha bg-superficie">
        {projetos.map((p) => (
          <LinhaProjeto key={p.id} projeto={p} aoExcluir={() => setExcluindo(p)} />
        ))}
      </ul>
      <DialogoConfirmar
        aberto={excluindo !== null}
        titulo="Excluir projeto?"
        rotuloConfirmar="Excluir"
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          if (excluindo) await repo.excluirProjeto(excluindo.id);
          setExcluindo(null);
        }}
      >
        O projeto de <strong className="text-texto">{excluindo?.cliente}</strong>, com arquivos e itens revisados, sai deste computador. Não dá para desfazer.
      </DialogoConfirmar>
    </>
  );
}
