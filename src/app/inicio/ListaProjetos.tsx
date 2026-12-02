/**
 * Projetos salvos neste computador, em cartões: miniatura da 1ª página,
 * cliente, orçamento, progresso da conferência e etapa. O cartão abre a etapa
 * certa (análise ou revisão). Excluir pede confirmação (não tem volta).
 */
import { FolderOpen, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Miniatura } from "../../components/Miniatura";
import { DialogoConfirmar } from "../../components/ui/Dialogo";
import { Vazio } from "../../components/ui/Vazio";
import { banco } from "../../lib/db/banco";
import * as repo from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { precisaConferir } from "../../lib/dominio/consistencia";
import type { Projeto } from "../../lib/dominio/tipos";
import { ROTULO_ETAPA, formatarData, rotuloOrcamento } from "../../lib/formatos";
import { pararAnalise } from "../analise/acompanhar";

const destino = (p: Projeto) => `/projeto/${p.id}/${p.etapa === "enviado" || p.etapa === "analisando" ? "analise" : "revisao"}`;

function CartaoProjeto({ projeto, aoExcluir }: { projeto: Projeto; aoExcluir: () => void }) {
  const primeiro = projeto.arquivos[0];
  const capa = useConsulta(() => (primeiro ? banco.paginas.get(`${primeiro.id}:1`) : Promise.resolve(undefined)), [primeiro?.id]);
  const resumo = useConsulta(async () => {
    const itens = (await repo.listarItens(projeto.id)).filter((e) => e.incluido);
    return { total: itens.length, prontos: itens.filter((e) => !precisaConferir(e)).length };
  }, [projeto.id]);
  const fracao = resumo?.total ? resumo.prontos / resumo.total : 0;

  return (
    <li>
      <article
        aria-label={projeto.cliente}
        className="group relative flex h-full flex-col overflow-hidden rounded-cartao border border-linha bg-superficie shadow-cartao transition-[translate,box-shadow,border-color] duration-300 ease-suave hover:-translate-y-0.5 hover:border-destaque/50"
      >
        <div className="relative aspect-[16/10] overflow-hidden border-b border-linha bg-white">
          {capa ? (
            <Miniatura
              blob={capa.imagem}
              alt={`Primeira página do projeto de ${projeto.cliente}`}
              loading="lazy"
              className="size-full object-cover object-top transition-transform duration-500 ease-suave group-hover:scale-[1.03]"
            />
          ) : (
            <div className="grid size-full place-items-center text-suave">
              <FolderOpen className="size-8" strokeWidth={1.25} aria-hidden />
            </div>
          )}
          <span className="absolute top-3 left-3 rounded-full bg-superficie/95 px-2.5 py-1 text-xs font-semibold shadow-cartao backdrop-blur">
            {ROTULO_ETAPA[projeto.etapa]}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="min-w-0">
            <h3 className="truncate font-semibold">
              <Link to={destino(projeto)} viewTransition className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
                {projeto.cliente}
              </Link>
            </h3>
            <p className="mt-0.5 truncate text-sm text-suave">
              {rotuloOrcamento(projeto.numeroOrcamento)} · {formatarData(projeto.criadoEm)}
            </p>
          </div>
          {resumo && resumo.total > 0 && (
            <div className="mt-auto">
              <div className="flex justify-between text-xs">
                <span className="text-suave">
                  {resumo.prontos} de {resumo.total} conferidos
                </span>
                <span className="font-semibold tabular-nums">{Math.round(fracao * 100)}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-superficie-2">
                <div className="h-full rounded-full bg-acao" style={{ width: `${fracao * 100}%` }} />
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={aoExcluir}
          aria-label={`Excluir projeto de ${projeto.cliente}`}
          className="absolute top-2 right-2 z-10 grid size-10 place-items-center rounded-full bg-superficie/95 text-suave shadow-cartao backdrop-blur transition-[opacity,color] hover:text-conferir focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </article>
    </li>
  );
}

export function ListaProjetos() {
  const projetos = useConsulta(() => repo.listarProjetos(), []);
  const [excluindo, setExcluindo] = useState<Projeto | null>(null);

  if (projetos === undefined) return <div className="h-48 animate-pulse rounded-cartao bg-superficie-2" aria-label="Carregando projetos" />;
  if (projetos.length === 0) {
    return <Vazio Icone={FolderOpen} titulo="Nenhum projeto ainda" texto="Envie o PDF ou as fotos do projeto. Os projetos ficam salvos neste computador." />;
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projetos.map((p) => (
          <CartaoProjeto key={p.id} projeto={p} aoExcluir={() => setExcluindo(p)} />
        ))}
      </ul>
      <DialogoConfirmar
        aberto={excluindo !== null}
        titulo="Excluir projeto?"
        rotuloConfirmar="Excluir"
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          if (excluindo) {
            pararAnalise(excluindo.id); // análise rodando em segundo plano: para de gastar a cota e de gravar
            await repo.excluirProjeto(excluindo.id);
          }
          setExcluindo(null);
        }}
      >
        O projeto de <strong className="text-texto">{excluindo?.cliente}</strong>, com arquivos e itens revisados, sai deste computador. Não dá para desfazer.
      </DialogoConfirmar>
    </>
  );
}
