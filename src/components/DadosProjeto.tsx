/**
 * Cliente e nº do orçamento no topo da revisão e da relação, com "Editar".
 * O nº do orçamento é opcional na criação e pode ser posto depois aqui.
 */
import { Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import * as repo from "../lib/db/repositorio";
import type { Projeto } from "../lib/dominio/tipos";
import { rotuloOrcamento } from "../lib/formatos";
import { Botao } from "./ui/Botao";
import { CampoTexto } from "./ui/Campo";
import { Dialogo } from "./ui/Dialogo";

interface DadosProjetoProps {
  projeto: Projeto;
  /** Chamado depois de salvar (ex.: refazer o PDF). */
  aoSalvar?: () => void;
}

export function DadosProjeto({ projeto, aoSalvar }: DadosProjetoProps) {
  const [aberto, setAberto] = useState(false);
  const [cliente, setCliente] = useState(projeto.cliente);
  const [numero, setNumero] = useState(projeto.numeroOrcamento);
  const [tentou, setTentou] = useState(false);
  const semNumero = !projeto.numeroOrcamento.trim();

  function abrir() {
    setCliente(projeto.cliente);
    setNumero(projeto.numeroOrcamento);
    setTentou(false);
    setAberto(true);
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!cliente.trim()) return;
    await repo.atualizarProjeto(projeto.id, { cliente: cliente.trim(), numeroOrcamento: numero.trim() });
    setAberto(false);
    aoSalvar?.();
  }

  return (
    <>
      <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 text-suave">
        <span className="truncate">{projeto.cliente}</span>
        <span aria-hidden>·</span>
        <span className={semNumero ? "text-estimado" : ""}>{rotuloOrcamento(projeto.numeroOrcamento)}</span>
        <button
          type="button"
          onClick={abrir}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-destaque transition-colors hover:bg-superficie-2"
        >
          <Pencil className="size-3.5" aria-hidden />
          {semNumero ? "Pôr nº do orçamento" : "Editar dados"}
        </button>
      </p>
      <Dialogo aberto={aberto} titulo="Dados do projeto" aoFechar={() => setAberto(false)}>
        <form id="form-dados-projeto" onSubmit={salvar} noValidate className="mt-3 flex flex-col gap-4 text-texto">
          <CampoTexto rotulo="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} erro={tentou && !cliente.trim() ? "Informe o nome do cliente." : undefined} autoComplete="off" />
          <CampoTexto rotulo="Nº do orçamento" value={numero} onChange={(e) => setNumero(e.target.value)} ajuda="Opcional. Aparece no PDF da relação." autoComplete="off" />
          <div className="flex flex-wrap justify-end gap-2">
            <Botao type="button" variante="fantasma" onClick={() => setAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit">Salvar</Botao>
          </div>
        </form>
      </Dialogo>
    </>
  );
}
