/**
 * Layout do PDF da relação de esquadrias (A4 paisagem, sempre claro, pensado
 * para impressão em preto e branco).
 *
 * - Topo em toda página: logo OFICIAL da Amancio (imagem original, com "desde 1990"),
 *   título, cliente e nº do orçamento.
 * - Tabela agrupada por tipo, ordenada por código, só com itens da relação.
 * - Modelo no formato do W.Vetro ("Janela de correr 02 folhas com fixo inferior").
 * - Toda linha tem medida (estimada quando o projeto não dá: marcada e com a faixa).
 * - Selo escrito ao lado do dado ("estimado · baixa", "conferir"): não depende de cor.
 * - Suprema como ícone: verde ✓ atende, amarelo ? avaliar, vermelho ✕ não atende
 *   (formas diferentes: dá para ler impresso em preto e branco; legenda no rodapé).
 * - Rodapé em toda página: aviso de conferência, legenda e número da página.
 */
import { Circle, Document, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { modeloWVetro } from "../dominio/modeloWVetro";
import { acionamentoPersiana } from "../dominio/persiana";
import { agruparPorTipo } from "../dominio/ordem";
import { ROTULO_TIPO, type Campo, type Esquadria, type Medida, type Projeto, type ResultadoSuprema } from "../dominio/tipos";
import { formatarData, formatarMedida, mm, rotuloOrcamento, ROTULO_REFERENCIA } from "../formatos";
import { FAMILIA_PDF } from "./fontes";

export const AVISO_RODAPE = "Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação.";

/** Cores do tema claro (src/styles/tokens.css). O papel é sempre claro. */
const COR = {
  texto: "#0c1a26",
  suave: "#52616a",
  linha: "#d5dde0",
  marinho: "#001c51",
  verde: "#18bc9c",
  estimado: "#8a5a00",
  conferir: "#b42318",
};

/** Ícone da Suprema: cor + forma (✓ ? ✕). */
const SUPREMA: Record<ResultadoSuprema, { fundo: string; traco: string; caminho: string; ponto?: boolean }> = {
  atende: { fundo: "#16a34a", traco: "#ffffff", caminho: "M4.6 8.3l2.3 2.3 4.6-4.9" },
  avaliar: { fundo: "#f5b301", traco: "#3d2a00", caminho: "M6.1 6.3a1.95 1.95 0 1 1 2.75 1.8c-.55.28-.85.7-.85 1.3v.35", ponto: true },
  nao_atende: { fundo: "#dc2626", traco: "#ffffff", caminho: "M5.5 5.5l5 5M10.5 5.5l-5 5" },
};

function IconeSuprema({ r, tamanho = 13 }: { r: ResultadoSuprema; tamanho?: number }) {
  const i = SUPREMA[r];
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 16 16">
      <Circle cx="8" cy="8" r="8" fill={i.fundo} />
      <Path d={i.caminho} stroke={i.traco} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {i.ponto && <Circle cx="8" cy="11.9" r="0.95" fill={i.traco} />}
    </Svg>
  );
}

const s = StyleSheet.create({
  pagina: { paddingTop: 74, paddingBottom: 44, paddingHorizontal: 28, fontFamily: FAMILIA_PDF, fontSize: 7.5, color: COR.texto },
  topo: { position: "absolute", top: 22, left: 28, right: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: COR.marinho, paddingBottom: 8 },
  rodape: { position: "absolute", bottom: 18, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: COR.suave },
  grupo: { fontSize: 10, fontWeight: 600, color: COR.marinho, marginTop: 10, marginBottom: 4 },
  cabecalho: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: COR.marinho, paddingBottom: 3, fontWeight: 600, fontSize: 6.5, color: COR.suave },
  linha: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: COR.linha, paddingVertical: 4, minHeight: 50, alignItems: "flex-start" },
  marca: { fontSize: 6, marginTop: 1 },
});

/** Larguras das colunas (somam a largura útil de 786 pt). */
const COL = { img: 86, cod: 40, amb: 84, modelo: 170, qtd: 26, med: 124, vidro: 96, cor: 74, pers: 46, sup: 40 };

function Marca({ c }: { c: Campo<unknown> }) {
  if (c.status === "confirmado") return null;
  const texto = c.status === "estimado" ? `estimado${c.confianca ? ` · ${c.confianca === "media" ? "média" : c.confianca}` : ""}` : "conferir";
  return <Text style={[s.marca, { color: c.status === "estimado" ? COR.estimado : COR.conferir }]}>[{texto}]</Text>;
}

function Celula({ largura, c, valor }: { largura: number; c?: Campo<unknown>; valor: string }) {
  return (
    <View style={{ width: largura, paddingRight: 5 }}>
      <Text>{valor}</Text>
      {c && <Marca c={c} />}
    </View>
  );
}

/** Faixa da estimativa de confiança baixa: "faixa 1.200–1.500 × 1.000–1.200 mm". */
function textoFaixa(c: Campo<Medida>): string | null {
  if (!c.faixa) return null;
  const [a, b] = c.faixa;
  return `faixa ${mm(a.largura)}–${mm(b.largura)} × ${mm(a.altura)}–${mm(b.altura)} mm`;
}

const ROTULO_PERSIANA = { sim: "Sim", nao: "Não" } as const;

/** "Sugestão: fazer com 04 folhas — cabe na Suprema com perfis simples, sem reforço" (sem a fonte). */
const sugestaoCurta = (t: string) => t.replace(/\s*\(.*$/, "");

function Linha({ e, imagem }: { e: Esquadria; imagem?: string }) {
  const acionamento = acionamentoPersiana(e);
  return (
    <View style={s.linha} wrap={false}>
      <View style={{ width: COL.img, height: 54, paddingRight: 8 }}>
        {imagem && <Image src={imagem} style={{ width: 78, height: 54, objectFit: "contain" }} />}
      </View>
      <View style={{ width: COL.cod, paddingRight: 4 }}>
        <Text style={{ fontWeight: 600, fontSize: 8.5 }}>{e.codigo.valor ?? "—"}</Text>
        <Marca c={e.codigo} />
      </View>
      <Celula largura={COL.amb} c={e.ambiente} valor={e.ambiente.valor ?? "—"} />
      <View style={{ width: COL.modelo, paddingRight: 6 }}>
        <Text style={{ fontWeight: 600, fontSize: 8 }}>{modeloWVetro(e)}</Text>
        <Marca c={e.modelo} />
        {e.suprema.sugestao && <Text style={{ fontSize: 6, color: COR.estimado, marginTop: 2 }}>{sugestaoCurta(e.suprema.sugestao)}</Text>}
      </View>
      <Celula largura={COL.qtd} c={e.quantidade} valor={e.quantidade.valor ? String(e.quantidade.valor) : "—"} />
      <View style={{ width: COL.med, paddingRight: 5 }}>
        <Text style={{ fontWeight: 600, fontSize: 8 }}>{e.medida.valor ? formatarMedida(e.medida.valor) : "—"}</Text>
        {e.medida.valor && <Text style={{ fontSize: 6, color: COR.suave }}>{ROTULO_REFERENCIA[e.medida.valor.referencia]}</Text>}
        {e.medida.faixa && <Text style={{ fontSize: 6, color: COR.suave }}>{textoFaixa(e.medida)}</Text>}
        <Marca c={e.medida} />
      </View>
      <Celula largura={COL.vidro} c={e.vidro} valor={e.vidro.valor ?? "—"} />
      <Celula largura={COL.cor} c={e.acabamento} valor={e.acabamento.valor ?? "—"} />
      <View style={{ width: COL.pers, paddingRight: 4 }}>
        <Text>{e.persiana.valor ? ROTULO_PERSIANA[e.persiana.valor] : "Não inf."}</Text>
        {acionamento && <Text style={{ fontSize: 6.5, color: COR.suave }}>{acionamento}</Text>}
        <Marca c={e.persiana} />
      </View>
      <View style={{ width: COL.sup, alignItems: "center", paddingTop: 1 }}>
        <IconeSuprema r={e.suprema.resultado} />
      </View>
    </View>
  );
}

function Cabecalho() {
  const titulos: [keyof typeof COL, string][] = [
    ["img", "DESENHO"], ["cod", "CÓD."], ["amb", "AMBIENTE"], ["modelo", "MODELO (W.VETRO)"], ["qtd", "QTD"], ["med", "MEDIDA (L × A)"],
    ["vidro", "VIDRO"], ["cor", "COR"], ["pers", "PERSIANA"], ["sup", "SUPREMA"],
  ];
  return (
    <View style={s.cabecalho} fixed={false}>
      {titulos.map(([k, t]) => (
        <Text key={k} style={{ width: COL[k], textAlign: k === "sup" ? "center" : "left" }}>
          {t}
        </Text>
      ))}
    </View>
  );
}

interface RelacaoPdfProps {
  projeto: Projeto;
  itens: Esquadria[];
  /** Imagem de cada item (data URL JPEG/PNG/SVG), por id. */
  imagens: Map<string, string>;
  geradoEm: Date;
  /** Endereço (navegador) ou caminho (Node) da logo oficial em PNG. */
  logo: string;
}

export function RelacaoPdf({ projeto, itens, imagens, geradoEm, logo }: RelacaoPdfProps) {
  const grupos = agruparPorTipo(itens);

  return (
    <Document title={`Relação de esquadrias — ${projeto.cliente} — ${rotuloOrcamento(projeto.numeroOrcamento)}`} author="Amancio Esquadrias" creator="Amancio Scan" language="pt-BR">
      <Page size="A4" orientation="landscape" style={s.pagina}>
        <View style={s.topo} fixed>
          <Image src={logo} style={{ width: 146, height: 27 }} />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 11, fontWeight: 600 }}>Relação de esquadrias de alumínio</Text>
            <Text style={{ color: COR.suave, marginTop: 2 }}>
              Cliente {projeto.cliente} · {rotuloOrcamento(projeto.numeroOrcamento)} · {formatarData(geradoEm.toISOString())}
            </Text>
          </View>
        </View>

        {grupos.map((g) => (
          <View key={g.tipo}>
            <Text style={s.grupo} minPresenceAhead={60}>
              {ROTULO_TIPO[g.tipo]} ({g.itens.length})
            </Text>
            <Cabecalho />
            {g.itens.map((e) => (
              <Linha key={e.id} e={e} imagem={imagens.get(e.id)} />
            ))}
          </View>
        ))}

        <View style={s.rodape} fixed>
          <Text>{AVISO_RODAPE}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <Text>Suprema:</Text>
            <IconeSuprema r="atende" tamanho={8} />
            <Text>atende</Text>
            <IconeSuprema r="avaliar" tamanho={8} />
            <Text>avaliar</Text>
            <IconeSuprema r="nao_atende" tamanho={8} />
            <Text>não atende</Text>
          </View>
          <Text render={({ pageNumber, totalPages }) => `Amancio Scan · página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
