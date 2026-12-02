/**
 * Ajustes: chave e modelo do Gemini, regras da linha Suprema, medidas típicas,
 * o que o sistema aprendeu, memória do Deca, categorias fora da relação e backup. Tudo fica neste computador.
 */
import { CircleCheck, Download, ExternalLink, Eye, EyeOff, KeyRound, PlugZap, Trash2, TriangleAlert, Upload } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Botao } from "../../components/ui/Botao";
import { CLASSE_ENTRADA, CampoTexto } from "../../components/ui/Campo";
import { Chip } from "../../components/ui/Chip";
import { DialogoConfirmar } from "../../components/ui/Dialogo";
import { CATEGORIAS_PADRAO_EXCLUIDAS } from "../../data/categorias";
import { MEDIDAS_TIPICAS } from "../../data/medidasTipicas";
import type { ResultadoTeste } from "../../lib/analise/gemini";
import { MODELOS_GRATIS } from "../../lib/analise/modelos";
import { registroUsoGemini } from "../../lib/analise/usoGemini";
import { AJUSTE_CORRECOES, type Correcao } from "../../lib/aprendizado";
import { lerArmazenamento, pedirArmazenamentoPermanente, tamanho, type Armazenamento } from "../../lib/db/armazenamento";
import { exportarBackup, importarBackup } from "../../lib/db/backup";
import { gravarAjuste, lerAjuste, listarProjetos } from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { ROTULO_TIPO, TIPOS, type Tipo } from "../../lib/dominio/tipos";
import { AJUSTE_MEMORIAS, dataCurta, type Memoria } from "../../lib/memoria";
import type { MedidaTipica } from "../../lib/regras/estimativa";
import { lerConfigSuprema } from "../../lib/regras/configSuprema";
import { AJUSTE_CHAVE, AJUSTE_MODELO, lerModelo } from "../analise/obterAnalisador";
import { AJUSTE_CHAVE_GROQ, MODELO_GROQ, testarChaveGroq } from "../deca/conversador";
import { CotaGemini } from "./CotaGemini";
import { EditorMedidas } from "./EditorMedidas";
import { EditorRegras } from "./EditorRegras";

type Aviso = { tipo: "ok" | "erro"; texto: string; detalhe?: string } | null;

function Secao({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-linha py-8 first:border-t-0 first:pt-0 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <p className="mt-1 text-sm text-suave">{texto}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Mensagem({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  const Icone = aviso.tipo === "ok" ? CircleCheck : TriangleAlert;
  return (
    <div role="status" className={`flex items-start gap-2 text-sm ${aviso.tipo === "ok" ? "text-confirmado" : "text-conferir"}`}>
      <Icone className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <span className="font-medium">{aviso.texto}</span>
        {aviso.detalhe && <span className="mt-1 block font-mono text-xs break-words text-suave">Google: {aviso.detalhe}</span>}
      </p>
    </div>
  );
}

const ROTULO_MODELO = new Map<string, string>(MODELOS_GRATIS.map((m) => [m.id, m.rotulo]));

function SecaoGemini({ chaveInicial, modeloInicial }: { chaveInicial: string; modeloInicial: string }) {
  const [chave, setChave] = useState(chaveInicial);
  const [modelo, setModelo] = useState(modeloInicial);
  const [visivel, setVisivel] = useState(false);
  const [testando, setTestando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const opcoes = ROTULO_MODELO.has(modelo) ? MODELOS_GRATIS : [...MODELOS_GRATIS, { id: modelo, rotulo: modelo }];

  async function salvar() {
    await gravarAjuste(AJUSTE_CHAVE, chave.trim());
    await gravarAjuste(AJUSTE_MODELO, modelo);
    setAviso({ tipo: "ok", texto: "Chave salva neste computador. Clique em Testar para conferir." });
  }

  /**
   * Testa e salva. Modelo só lotado agora: mantém a escolha (a análise insiste nele e
   * usa uma reserva Flash quando preciso). Modelo sem cota ou inexistente: troca e salva.
   */
  async function testar() {
    setTestando(true);
    let r: ResultadoTeste;
    try {
      const { testarChaveGemini } = await import("../../lib/analise/gemini");
      r = await testarChaveGemini(chave.trim(), modelo, registroUsoGemini);
    } catch {
      setAviso({ tipo: "erro", texto: "Não deu para carregar o teste. Recarregue a página e tente de novo." });
      return;
    } finally {
      setTestando(false);
    }
    if (!r.ok) {
      setAviso({ tipo: "erro", texto: r.erro.texto, detalhe: r.erro.detalhe });
      return;
    }
    const soLotado = r.trocou && r.motivoTroca === "sobrecarregado";
    const escolhido = soLotado ? modelo : r.modelo;
    await gravarAjuste(AJUSTE_CHAVE, chave.trim());
    await gravarAjuste(AJUSTE_MODELO, escolhido);
    setModelo(escolhido);
    setAviso({
      tipo: "ok",
      texto: !r.trocou
        ? `Conectado com ${r.modelo}. Chave salva.`
        : soLotado
          ? `Conectado. O ${modelo} está lotado neste momento e o ${r.modelo} respondeu. A análise sempre tenta o ${modelo} primeiro e só usa outro Flash quando ele estiver cheio.`
          : `Conectado. O modelo escolhido não está liberado na sua chave; troquei para ${r.modelo}, que funcionou. Já está salvo.`,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <CampoTexto
          rotulo="Chave do Gemini"
          type={visivel ? "text" : "password"}
          value={chave}
          onChange={(e) => setChave(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="[&_input]:pr-12"
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Esconder chave" : "Mostrar chave"}
          className="absolute right-1 bottom-0 grid size-11 place-items-center rounded-full text-suave hover:text-texto"
        >
          {visivel ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Modelo
        <select value={modelo} onChange={(e) => setModelo(e.target.value)} className={CLASSE_ENTRADA}>
          {opcoes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.rotulo}
            </option>
          ))}
        </select>
        <span className="text-xs font-normal text-suave">Todos grátis. O 3.8 Flash lê melhor as plantas. Se ele estiver lotado, a análise espera um pouco e, se precisar, usa outro Flash; nunca o Flash-Lite, que erra mais.</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Botao Icone={PlugZap} onClick={testar} carregando={testando} disabled={!chave.trim()}>
          Testar e salvar
        </Botao>
        <Botao variante="secundario" Icone={KeyRound} onClick={salvar} disabled={!chave.trim()}>
          Só salvar
        </Botao>
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-destaque underline decoration-1 underline-offset-4 hover:decoration-2"
        >
          Criar chave grátis <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      <Mensagem aviso={aviso} />
      <CotaGemini editavel />
      <p className="rounded-xl bg-superficie-2 px-4 py-3 text-sm text-suave">
        No plano grátis, o Google pode usar o conteúdo enviado para melhorar os produtos dele. A chave fica só neste navegador e não vai no backup.
      </p>
    </div>
  );
}

/** Chave grátis do Groq, opcional: só o Deca usa (limite separado do Gemini da análise). */
function SecaoGroq({ chaveInicial }: { chaveInicial: string }) {
  const [chave, setChave] = useState(chaveInicial);
  const [visivel, setVisivel] = useState(false);
  const [testando, setTestando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  async function testar() {
    setTestando(true);
    const r = await testarChaveGroq(chave.trim()).finally(() => setTestando(false));
    if (!r.ok) {
      setAviso({ tipo: "erro", texto: r.texto });
      return;
    }
    await gravarAjuste(AJUSTE_CHAVE_GROQ, chave.trim());
    setAviso({ tipo: "ok", texto: "Conectado. O Deca passa a responder pelo Groq (o Gemini fica de reserva)." });
  }

  async function remover() {
    setChave("");
    await gravarAjuste(AJUSTE_CHAVE_GROQ, "");
    setAviso({ tipo: "ok", texto: "Chave do Groq removida. O Deca volta a usar o Gemini." });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <CampoTexto
          rotulo="Chave do Groq (opcional)"
          type={visivel ? "text" : "password"}
          value={chave}
          onChange={(e) => setChave(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="[&_input]:pr-12"
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Esconder chave do Groq" : "Mostrar chave do Groq"}
          className="absolute right-1 bottom-0 grid size-11 place-items-center rounded-full text-suave hover:text-texto"
        >
          {visivel ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Botao Icone={PlugZap} onClick={testar} carregando={testando} disabled={!chave.trim()}>
          Conectar Groq
        </Botao>
        {chaveInicial.trim() || chave.trim() ? (
          <Botao variante="fantasma" Icone={Trash2} onClick={remover}>
            Remover
          </Botao>
        ) : null}
        <a
          href="https://console.groq.com/keys"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-destaque underline decoration-1 underline-offset-4 hover:decoration-2"
        >
          Criar chave grátis <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      <Mensagem aviso={aviso} />
      <p className="rounded-xl bg-superficie-2 px-4 py-3 text-sm text-suave">
        Sem cartão. Com ela, o Deca responde pelo Groq ({MODELO_GROQ}), que tem limite próprio e não gasta a cota do Gemini da análise. Se o
        limite do Groq acabar, o Gemini responde no lugar. A chave fica só neste navegador e não vai no backup.
      </p>
    </div>
  );
}

function SecaoCategorias({ inicial }: { inicial: Tipo[] }) {
  const [excluidas, setExcluidas] = useState(new Set(inicial));
  return (
    <div className="flex flex-wrap gap-2">
      {TIPOS.map((t) => (
        <Chip
          key={t}
          ativo={!excluidas.has(t)}
          aoAlternar={() => {
            const nova = new Set(excluidas);
            if (nova.has(t)) nova.delete(t);
            else nova.add(t);
            setExcluidas(nova);
            void gravarAjuste("categorias.excluidas", [...nova]);
          }}
        >
          {ROTULO_TIPO[t]}
        </Chip>
      ))}
    </div>
  );
}

/** Quanto os projetos ocupam e se o navegador pode apagá-los quando o disco enche. */
function Espaco() {
  const [info, setInfo] = useState<Armazenamento | null | undefined>();
  useEffect(() => {
    void lerArmazenamento().then(setInfo);
  }, []);
  if (!info) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-suave">
      {info.usadoBytes !== undefined && <span>{tamanho(info.usadoBytes)} usados neste navegador.</span>}
      {info.permanente ? (
        <span className="text-confirmado">Protegido: o navegador não apaga sozinho.</span>
      ) : (
        <>
          <span>Sem proteção: se o disco encher, o navegador pode apagar os projetos.</span>
          <button
            type="button"
            onClick={async () => {
              await pedirArmazenamentoPermanente();
              setInfo(await lerArmazenamento());
            }}
            className="min-h-10 rounded-full px-2 font-medium text-destaque underline underline-offset-2"
          >
            Proteger
          </button>
        </>
      )}
    </p>
  );
}

function SecaoBackup({ aoImportar }: { aoImportar: () => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, setOcupado] = useState<"exportando" | "importando" | null>(null);

  async function exportar() {
    setOcupado("exportando");
    let blob: Blob;
    try {
      blob = await exportarBackup();
    } catch (e) {
      console.error(e);
      setAviso({ tipo: "erro", texto: "Não deu para montar o backup. Recarregue a página e tente de novo." });
      return;
    } finally {
      setOcupado(null);
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amancio-scan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setAviso({ tipo: "ok", texto: "Backup exportado. Guarde o arquivo em lugar seguro." });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Botao variante="secundario" Icone={Download} onClick={exportar} carregando={ocupado === "exportando"} disabled={ocupado !== null}>
          Exportar backup
        </Botao>
        <Botao variante="secundario" Icone={Upload} onClick={() => entrada.current?.click()} carregando={ocupado === "importando"} disabled={ocupado !== null}>
          Importar backup
        </Botao>
        <input
          ref={entrada}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo de backup"
          onChange={(e) => {
            setArquivo(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
      </div>
      <Mensagem aviso={aviso} />
      <Espaco />
      <DialogoConfirmar
        aberto={arquivo !== null}
        titulo="Importar este backup?"
        rotuloConfirmar="Substituir dados"
        aoFechar={() => setArquivo(null)}
        aoConfirmar={async () => {
          const f = arquivo;
          setArquivo(null);
          if (!f) return;
          setOcupado("importando");
          setAviso({ tipo: "ok", texto: "Importando… as páginas dos projetos são refeitas a partir dos PDFs e fotos. Pode levar alguns minutos; não feche a página." });
          try {
            const r = await importarBackup(f);
            aoImportar();
            setAviso({ tipo: "ok", texto: `Backup importado: ${r.projetos} projeto(s).` });
          } catch (e) {
            setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : "Backup inválido." });
          } finally {
            setOcupado(null);
          }
        }}
      >
        Os projetos e ajustes deste computador serão trocados pelos do arquivo. A chave do Gemini continua.
      </DialogoConfirmar>
    </div>
  );
}

/** Uma linha de lista com botão de esquecer (aprendizado e memória do Deca). */
function ItemLembrado({ children, rotuloEsquecer, aoEsquecer }: { children: ReactNode; rotuloEsquecer: string; aoEsquecer: () => void }) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-linha bg-superficie px-4 py-3 text-sm">
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label={rotuloEsquecer}
        onClick={aoEsquecer}
        className="grid size-10 shrink-0 place-items-center rounded-full text-suave hover:bg-conferir-fundo hover:text-conferir"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </li>
  );
}

/** O que o sistema aprendeu com as correções da revisão (entra nas próximas análises). */
function SecaoAprendizado({ inicial }: { inicial: Correcao[] }) {
  const [lista, setLista] = useState(inicial);
  const gravar = (nova: Correcao[]) => {
    setLista(nova);
    void gravarAjuste(AJUSTE_CORRECOES, nova);
  };
  if (lista.length === 0) {
    return <p className="text-sm text-suave">Nada ainda. Quando você corrigir o modelo ou o tipo de uma esquadria na revisão, a correção aparece aqui.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {lista.map((c, i) => (
        <ItemLembrado key={`${c.lido}-${c.correto}-${i}`} rotuloEsquecer={`Esquecer a correção ${c.correto}`} aoEsquecer={() => gravar(lista.filter((_, j) => j !== i))}>
          <p className="text-suave">
            A IA leu <span className="text-texto line-through decoration-conferir/70">{c.lido}</span>
          </p>
          <p className="font-medium">O certo: {c.correto}</p>
        </ItemLembrado>
      ))}
    </ul>
  );
}

/** O que a Amancio contou ao Deca (atualiza sozinha quando o Deca guarda algo). */
function SecaoMemoria() {
  const dados = useConsulta(async () => ({ memorias: await lerAjuste<Memoria[]>(AJUSTE_MEMORIAS, []), projetos: await listarProjetos() }), []);
  if (!dados) return null;
  const { memorias, projetos } = dados;
  if (memorias.length === 0) {
    return <p className="text-sm text-suave">Nada ainda. Conte ao Deca como a Amancio trabalha (ex.: “lembra que janela de banheiro aqui é maxim-ar”) e aparece aqui.</p>;
  }
  const cliente = (id: string) => projetos.find((p) => p.id === id)?.cliente ?? "projeto excluído";
  return (
    <ul className="flex flex-col gap-2">
      {memorias.map((m) => (
        <ItemLembrado key={m.id} rotuloEsquecer={`Esquecer: ${m.texto}`} aoEsquecer={() => void gravarAjuste(AJUSTE_MEMORIAS, memorias.filter((x) => x.id !== m.id))}>
          <p>{m.texto}</p>
          <p className="mt-1 text-xs text-suave">{m.projetoId ? `Só no projeto ${cliente(m.projetoId)}` : "Hábito geral"} · {dataCurta(m.data)}</p>
        </ItemLembrado>
      ))}
    </ul>
  );
}

export function Ajustes() {
  const dados = useConsulta(async () => ({
    chave: await lerAjuste(AJUSTE_CHAVE, ""),
    chaveGroq: await lerAjuste(AJUSTE_CHAVE_GROQ, ""),
    modelo: await lerModelo(),
    suprema: await lerConfigSuprema(),
    medidas: await lerAjuste<MedidaTipica[]>("regras.medidas", MEDIDAS_TIPICAS),
    categorias: await lerAjuste<Tipo[]>("categorias.excluidas", CATEGORIAS_PADRAO_EXCLUIDAS),
    correcoes: await lerAjuste<Correcao[]>(AJUSTE_CORRECOES, []),
  }), []);
  // Os editores guardam o próprio estado; depois de importar um backup, a chave
  // "versao" muda e eles recomeçam com os dados novos. O Backup fica fora dela,
  // senão a mensagem "Backup importado" sumia junto.
  const [versao, setVersao] = useState(0);
  const valores = dados;

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-medium tracking-tight">Ajustes</h1>
      <p className="mt-2 text-suave">Tudo fica salvo neste computador.</p>
      {!valores ? (
        <div className="mt-8 h-64 animate-pulse rounded-cartao bg-superficie-2" aria-label="Carregando" />
      ) : (
        <div className="mt-10">
          <Fragment key={versao}>
            <Secao titulo="Gemini" texto="IA grátis do Google que lê os projetos.">
              <SecaoGemini chaveInicial={valores.chave} modeloInicial={valores.modelo} />
            </Secao>
            <Secao titulo="Deca mais rápido" texto="Opcional. IA grátis do Groq só para a conversa do Deca.">
              <SecaoGroq chaveInicial={valores.chaveGroq} />
            </Secao>
            <Secao titulo="Linha Suprema" texto="Curvas do catálogo técnico da Suprema (largura × altura por pressão de vento). Fonte não oficial só mostra “avaliar”.">
              <EditorRegras inicial={valores.suprema} />
            </Secao>
            <Secao titulo="Alturas padrão e medidas típicas" texto="A largura sai da escala da planta (IA ou régua) e a altura vem daqui. As faixas só entram quando o projeto não dá nenhuma base. Valores de partida: ajuste ao padrão da Amancio.">
              <EditorMedidas inicial={valores.medidas} />
            </Secao>
            <Secao titulo="O que o sistema aprendeu" texto="Correções suas de modelo e tipo. Entram nas próximas análises para a IA seguir o jeito da Amancio.">
              <SecaoAprendizado inicial={valores.correcoes} />
            </Secao>
            <Secao titulo="Memória do Deca" texto="O que você contou ao Deca. Hábito geral vale como referência em todo projeto; nota de um projeto vale só nele. O que o projeto mostra sempre vence.">
              <SecaoMemoria />
            </Secao>
            <Secao titulo="Categorias na relação" texto="Tipos desmarcados entram fora da relação nas próximas análises.">
              <SecaoCategorias inicial={valores.categorias} />
            </Secao>
          </Fragment>
          <Secao titulo="Backup" texto="Projetos, revisões e ajustes num arquivo. A chave não vai junto.">
            <SecaoBackup aoImportar={() => setVersao((v) => v + 1)} />
          </Secao>
        </div>
      )}
    </section>
  );
}

export { Ajustes as Component };
