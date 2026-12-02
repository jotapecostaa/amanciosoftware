/**
 * Tela "Novo projeto": cliente, nº do orçamento (opcional, editável depois) e arquivos.
 * As páginas aparecem em miniatura enquanto são lidas. "Analisar projeto"
 * salva tudo no banco local e abre a análise.
 */
import { CircleAlert, FileText, Image as IconeImagem, ScanText, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { AreaSoltar } from "../../components/AreaSoltar";
import { Miniatura } from "../../components/Miniatura";
import { Botao } from "../../components/ui/Botao";
import { CampoTexto } from "../../components/ui/Campo";
import { pedirArmazenamentoPermanente } from "../../lib/db/armazenamento";
import * as repo from "../../lib/db/repositorio";
import { plural } from "../../lib/formatos";
import { useArquivos, type ArquivoSelecionado } from "./useArquivos";

function CartaoArquivo({ a, aoRemover }: { a: ArquivoSelecionado; aoRemover: () => void }) {
  const Icone = a.tipo === "application/pdf" ? FileText : IconeImagem;
  return (
    <li className="rounded-cartao border border-linha bg-superficie p-4">
      <div className="flex items-start gap-3">
        <Icone className="mt-0.5 size-5 shrink-0 text-suave" strokeWidth={1.75} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{a.arquivo.name}</p>
          <p className={`text-sm ${a.estado === "erro" ? "font-medium text-conferir" : "text-suave"}`}>
            {a.estado === "erro" ? (
              <span className="inline-flex items-center gap-1.5">
                <CircleAlert className="size-4" aria-hidden />
                {a.erro}
              </span>
            ) : a.estado === "lendo" ? (
              `Lendo… ${plural(a.paginas.length, "página")}`
            ) : (
              plural(a.paginas.length, "página")
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={aoRemover}
          aria-label={`Remover ${a.arquivo.name}`}
          className="grid size-11 shrink-0 place-items-center rounded-full text-suave transition-colors hover:bg-superficie-2 hover:text-texto"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {a.paginas.length > 0 && (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] items-start gap-2">
          {a.paginas.map((p) => (
            <li key={p.numero}>
              <Miniatura
                blob={p.imagem}
                alt={`${a.arquivo.name}, página ${p.numero}`}
                style={{ aspectRatio: `${p.largura} / ${p.altura}` }}
                className="w-full rounded-lg border border-linha bg-white object-contain"
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Novo() {
  const navegar = useNavigate();
  const local = useLocation();
  const { arquivos, adicionar, remover, receberIniciais, validos, prontos } = useArquivos();
  const [cliente, setCliente] = useState("");
  const [numero, setNumero] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string>();

  useEffect(() => receberIniciais((local.state as { arquivos?: File[] } | null)?.arquivos), [local.state, receberIniciais]);

  const erroCliente = tentou && !cliente.trim() ? "Informe o nome do cliente." : undefined;

  async function analisar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!cliente.trim() || !prontos) return;
    void pedirArmazenamentoPermanente(); // agora (clique da pessoa): o navegador não apaga os projetos se o disco encher
    setSalvando(true);
    setErroSalvar(undefined);
    let projetoId: string | undefined;
    try {
      const projeto = await repo.criarProjeto({ cliente, numeroOrcamento: numero });
      projetoId = projeto.id;
      for (const a of validos) {
        const salvo = await repo.salvarArquivo(projeto.id, { nome: a.arquivo.name, mime: a.tipo, blob: a.arquivo, paginas: a.paginas.length });
        await repo.salvarPaginas(salvo.id, a.paginas);
      }
      navegar(`/projeto/${projeto.id}/analise${local.search}`);
    } catch (erro) {
      console.error(erro);
      // Não deixa projeto pela metade na lista (faltando arquivo ou página).
      if (projetoId) await repo.excluirProjeto(projetoId).catch(() => {});
      setSalvando(false);
      setErroSalvar("Não foi possível salvar o projeto neste navegador. Libere espaço no computador e tente de novo.");
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-medium tracking-tight text-balance">Novo projeto</h1>
      <p className="mt-2 text-suave">Os dados aparecem no cabeçalho da relação impressa.</p>

      <form onSubmit={analisar} noValidate className="mt-8 flex flex-col gap-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto rotulo="Cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} erro={erroCliente} autoComplete="off" required />
          <CampoTexto rotulo="Nº do orçamento (opcional)" value={numero} onChange={(e) => setNumero(e.target.value)} ajuda="Dá para pôr depois, na revisão." autoComplete="off" />
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Arquivos do projeto</h2>
          <AreaSoltar aoReceber={adicionar} />
          {arquivos.length > 0 && (
            <ul className="flex flex-col gap-3" aria-live="polite">
              {arquivos.map((a) => (
                <CartaoArquivo key={a.id} a={a} aoRemover={() => remover(a.id)} />
              ))}
            </ul>
          )}
          {tentou && validos.length === 0 && <p className="text-sm font-medium text-conferir">Adicione ao menos um arquivo válido.</p>}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-linha pt-6">
          {erroSalvar && (
            <p role="alert" className="mr-auto text-sm font-medium text-conferir">
              {erroSalvar}
            </p>
          )}
          <Botao type="submit" Icone={ScanText} carregando={salvando} disabled={validos.length > 0 && !prontos}>
            Analisar projeto
          </Botao>
        </div>
      </form>
    </section>
  );
}

export { Novo as Component };
