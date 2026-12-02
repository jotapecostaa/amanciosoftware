/**
 * Tela da Relação: gera o PDF com os itens revisados, mostra a prévia e
 * oferece Baixar PDF e Imprimir (o mesmo arquivo nos dois).
 */
import { ArrowLeft, Download, FileSpreadsheet, FileText, Printer, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import { DadosProjeto } from "../../components/DadosProjeto";
import { Botao } from "../../components/ui/Botao";
import { Vazio } from "../../components/ui/Vazio";
import * as repo from "../../lib/db/repositorio";
import { precisaConferir } from "../../lib/dominio/consistencia";
import type { Projeto } from "../../lib/dominio/tipos";
import { plural } from "../../lib/formatos";
import { gerarCsv, nomeArquivoCsv } from "../../lib/relacao/exportar";
import { nomeArquivoRelacao } from "../../lib/relacao/nomes";
import { prepararImagens } from "../../lib/relacao/imagens";
import { prepararItensDaRelacao } from "../../lib/relacao/preparar";
import { imprimirPdf } from "../../lib/relacao/imprimir";

interface Gerado {
  projeto: Projeto;
  pdf: Blob;
  url: string;
  /** Planilha CSV da mesma relação. */
  urlCsv: string;
  itens: number;
  conferir: number;
}

export function Relacao() {
  const { id = "" } = useParams();
  const { search } = useLocation();
  const [gerado, setGerado] = useState<Gerado | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    let ativo = true;
    let url: string | undefined;
    let urlCsv: string | undefined;
    (async () => {
      const projeto = await repo.lerProjeto(id);
      if (!projeto) throw new Error("Projeto não encontrado.");
      const itens = await prepararItensDaRelacao(id);
      const { gerarRelacaoPdf } = await import("../../lib/relacao/gerar"); // biblioteca de PDF só aqui
      const pdf = await gerarRelacaoPdf(projeto, itens, await prepararImagens(itens));
      if (!ativo) return;
      url = URL.createObjectURL(pdf);
      urlCsv = URL.createObjectURL(new Blob([gerarCsv(projeto, itens)], { type: "text/csv;charset=utf-8" }));
      setGerado({ projeto, pdf, url, urlCsv, itens: itens.length, conferir: itens.filter(precisaConferir).length });
    })().catch((e: unknown) => {
      console.error(e);
      if (ativo) setErro(e instanceof Error && e.message === "Projeto não encontrado." ? e.message : "Não foi possível gerar o PDF. Tente de novo.");
    });
    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
      if (urlCsv) URL.revokeObjectURL(urlCsv);
    };
  }, [id, rodada]);

  const concluir = () => void repo.atualizarProjeto(id, { etapa: "concluido" });

  if (erro) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <Vazio
          Icone={TriangleAlert}
          titulo="A relação não foi gerada"
          texto={erro}
          acao={
            <Botao
              Icone={RotateCw}
              onClick={() => {
                setErro(null);
                setRodada((r) => r + 1);
              }}
            >
              Tentar de novo
            </Botao>
          }
        />
      </section>
    );
  }

  return (
    <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:py-10">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-medium tracking-tight">Relação</h1>
          {gerado && <DadosProjeto projeto={gerado.projeto} aoSalvar={() => setRodada((r) => r + 1)} />}
        </div>

        {!gerado ? (
          <p className="flex items-center gap-2 text-suave" aria-live="polite">
            <RotateCw className="size-4 animate-spin" aria-hidden /> Montando o PDF…
          </p>
        ) : (
          <>
            <p className="text-sm">
              <span className="font-semibold">{plural(gerado.itens, "esquadria")}</span> na relação.
              {gerado.conferir > 0 && (
                <span className="mt-2 flex items-start gap-2 rounded-xl bg-estimado-fundo px-3 py-2.5 text-estimado">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {plural(gerado.conferir, "item", "itens")} com dado estimado ou a conferir. Eles saem marcados no PDF.
                </span>
              )}
            </p>
            <div className="flex flex-col gap-2">
              <Botao Icone={Download} baixar={{ href: gerado.url, nome: nomeArquivoRelacao(gerado.projeto) }} onClick={concluir}>
                Baixar PDF
              </Botao>
              <Botao variante="secundario" Icone={FileSpreadsheet} baixar={{ href: gerado.urlCsv, nome: nomeArquivoCsv(gerado.projeto) }} onClick={concluir}>
                Baixar planilha
              </Botao>
              <Botao
                variante="secundario"
                Icone={Printer}
                onClick={() => {
                  imprimirPdf(gerado.pdf);
                  concluir();
                }}
              >
                Imprimir
              </Botao>
              <Botao variante="fantasma" Icone={ArrowLeft} para={`/projeto/${id}/revisao${search}`}>
                Voltar para a revisão
              </Botao>
            </div>
          </>
        )}
      </div>

      <div className="max-lg:hidden">
        {gerado ? (
          <iframe title="Prévia da relação" src={gerado.url} className="h-[calc(100dvh-9rem)] w-full rounded-cartao border border-linha bg-white" />
        ) : (
          <div className="grid h-[calc(100dvh-9rem)] place-items-center rounded-cartao border border-dashed border-linha text-suave">
            <FileText className="size-10 animate-pulse" strokeWidth={1.25} aria-hidden />
          </div>
        )}
      </div>
    </section>
  );
}

export { Relacao as Component };
