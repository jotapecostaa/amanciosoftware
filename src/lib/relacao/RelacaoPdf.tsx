/**
 * Layout do PDF da relação de esquadrias (A4 paisagem, sempre claro, pensado
 * para impressão em preto e branco).
 *
 * - Topo em toda página: logo da Amancio, título, cliente e nº do orçamento.
 * - Página 1: resumo (itens, unidades, para conferir, por tipo).
 * - Tabela agrupada por tipo, ordenada por código, só com itens da relação.
 * - Selo escrito ao lado do dado ("estimado · baixa", "conferir"): não depende de cor.
 * - Rodapé em toda página: aviso de conferência e número da página.
 */
import { Document, Image, Page, Path, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { precisaConferir } from "../dominio/consistencia";
import { ordenarItens } from "../dominio/ordem";
import { ROTULO_TIPO, TIPOS, type Campo, type Esquadria, type Medida, type Projeto } from "../dominio/tipos";
import { formatarData, formatarMedida, mm, ROTULO_REFERENCIA } from "../formatos";
import { FAMILIA_PDF } from "./fontes";

export const AVISO_RODAPE = "Medidas estimadas precisam ser conferidas antes do orçamento final e da fabricação.";

/** Cores do tema claro (src/styles/tokens.css). O papel é sempre claro. */
const COR = {
  texto: "#0c1a26",
  suave: "#52616a",
  linha: "#d5dde0",
  faixa: "#ecf1f1",
  marinho: "#001c51",
  verde: "#18bc9c",
  estimado: "#8a5a00",
  conferir: "#b42318",
};

const s = StyleSheet.create({
  pagina: { paddingTop: 74, paddingBottom: 44, paddingHorizontal: 28, fontFamily: FAMILIA_PDF, fontSize: 7.5, color: COR.texto },
  topo: { position: "absolute", top: 22, left: 28, right: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: COR.marinho, paddingBottom: 8 },
  rodape: { position: "absolute", bottom: 18, left: 28, right: 28, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: COR.suave },
  resumo: { flexDirection: "row", gap: 18, marginBottom: 10, padding: 10, backgroundColor: COR.faixa, borderRadius: 4 },
  numero: { fontSize: 14, fontWeight: 600 },
  rotuloResumo: { fontSize: 7, color: COR.suave },
  grupo: { fontSize: 10, fontWeight: 600, color: COR.marinho, marginTop: 10, marginBottom: 4 },
  cabecalho: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: COR.marinho, paddingBottom: 3, fontWeight: 600, fontSize: 6.5, color: COR.suave },
  linha: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: COR.linha, paddingVertical: 4, minHeight: 50, alignItems: "flex-start" },
  marca: { fontSize: 6, marginTop: 1 },
});

/** Larguras das colunas (somam a largura útil de 786 pt). */
const COL = { img: 58, cod: 38, amb: 64, tipo: 98, qtd: 24, med: 92, vidro: 76, acab: 56, pers: 44, sup: 52, obs: 184 };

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

function textoMedida(c: Campo<Medida>): string {
  if (c.faixa) {
    const [a, b] = c.faixa;
    return `${mm(a.largura)}–${mm(b.largura)} × ${mm(a.altura)}–${mm(b.altura)} mm`;
  }
  return c.valor ? formatarMedida(c.valor) : "—";
}

const ROTULO_SUPREMA = { atende: "Atende", nao_atende: "Não atende", avaliar: "Avaliar" } as const;
const ROTULO_PERSIANA = { sim: "Sim", nao: "Não" } as const;

function Linha({ e, imagem }: { e: Esquadria; imagem?: string }) {
  return (
    <View style={s.linha} wrap={false}>
      <View style={{ width: COL.img, height: 42, paddingRight: 6 }}>
        {imagem && <Image src={imagem} style={{ width: 52, height: 42, objectFit: "contain" }} />}
        {e.imagem.tipo === "ilustrativa" && <Text style={{ fontSize: 5, color: COR.suave }}>ilustrativa</Text>}
      </View>
      <View style={{ width: COL.cod, paddingRight: 4 }}>
        <Text style={{ fontWeight: 600, fontSize: 8.5 }}>{e.codigo.valor ?? "—"}</Text>
        <Marca c={e.codigo} />
      </View>
      <Celula largura={COL.amb} c={e.ambiente} valor={e.ambiente.valor ?? "—"} />
      <Celula largura={COL.tipo} c={e.modelo} valor={e.modelo.valor ?? (e.tipo.valor ? ROTULO_TIPO[e.tipo.valor] : "—")} />
      <Celula largura={COL.qtd} c={e.quantidade} valor={e.quantidade.valor ? String(e.quantidade.valor) : "—"} />
      <View style={{ width: COL.med, paddingRight: 5 }}>
        <Text style={{ fontWeight: 600 }}>{textoMedida(e.medida)}</Text>
        {e.medida.valor && <Text style={{ fontSize: 6, color: COR.suave }}>{ROTULO_REFERENCIA[e.medida.valor.referencia]}</Text>}
        <Marca c={e.medida} />
      </View>
      <Celula largura={COL.vidro} c={e.vidro} valor={e.vidro.valor ?? "—"} />
      <Celula largura={COL.acab} c={e.acabamento} valor={e.acabamento.valor ?? "—"} />
      <Celula largura={COL.pers} c={e.persiana} valor={e.persiana.valor ? ROTULO_PERSIANA[e.persiana.valor] : "Não inf."} />
      <Celula largura={COL.sup} valor={ROTULO_SUPREMA[e.suprema.resultado]} />
      <View style={{ width: COL.obs }}>
        <Text>{e.observacoesWVetro || " "}</Text>
        {e.suprema.resultado !== "atende" && <Text style={{ fontSize: 6, color: COR.suave, marginTop: 2 }}>Suprema: {e.suprema.nota}</Text>}
      </View>
    </View>
  );
}

function Cabecalho() {
  const titulos: [keyof typeof COL, string][] = [
    ["img", "IMAGEM"], ["cod", "CÓD."], ["amb", "AMBIENTE"], ["tipo", "TIPO / MODELO"], ["qtd", "QTD"], ["med", "MEDIDA"],
    ["vidro", "VIDRO"], ["acab", "ACABAMENTO"], ["pers", "PERSIANA"], ["sup", "SUPREMA"], ["obs", "OBSERVAÇÕES PARA O W.VETRO"],
  ];
  return (
    <View style={s.cabecalho} fixed={false}>
      {titulos.map(([k, t]) => (
        <Text key={k} style={{ width: COL[k] }}>
          {t}
        </Text>
      ))}
    </View>
  );
}

/** Logo da Amancio em vetor (mesmo traço do site) + nome. */
function Logo() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Svg viewBox="0 0 44 44" style={{ width: 24, height: 24 }}>
        <Rect x="1.25" y="1.25" width="41.5" height="41.5" stroke={COR.marinho} strokeWidth={2.5} fill="none" />
        <Rect x="5.5" y="5.5" width="33" height="33" stroke={COR.marinho} strokeWidth={1.2} fill="none" opacity={0.55} />
        <Path d="M12 20.5V12h8.5M24.5 20.5V12H33M12 33v-8.5h8.5M24.5 33v-8.5H33" stroke={COR.verde} strokeWidth={3} fill="none" />
      </Svg>
      <View>
        <Text style={{ fontSize: 13, fontWeight: 600, color: COR.marinho, lineHeight: 1 }}>Amancio</Text>
        <Text style={{ fontSize: 5, letterSpacing: 2.2, color: COR.marinho, marginTop: 2 }}>ESQUADRIAS</Text>
      </View>
    </View>
  );
}

interface RelacaoPdfProps {
  projeto: Projeto;
  itens: Esquadria[];
  /** Imagem de cada item (data URL JPEG/PNG/SVG), por id. */
  imagens: Map<string, string>;
  geradoEm: Date;
}

export function RelacaoPdf({ projeto, itens, imagens, geradoEm }: RelacaoPdfProps) {
  const naRelacao = itens.filter((e) => e.incluido);
  const grupos = TIPOS.map((t) => ({ tipo: t, itens: ordenarItens(naRelacao.filter((e) => (e.tipo.valor ?? "outro") === t)) })).filter((g) => g.itens.length);
  const unidades = naRelacao.reduce((soma, e) => soma + (e.quantidade.valor ?? 0), 0);
  const conferir = naRelacao.filter(precisaConferir).length;

  return (
    <Document title={`Relação de esquadrias — ${projeto.cliente} — ${projeto.numeroOrcamento}`} author="Amancio Esquadrias" creator="Amancio Scan" language="pt-BR">
      <Page size="A4" orientation="landscape" style={s.pagina}>
        <View style={s.topo} fixed>
          <Logo />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 11, fontWeight: 600 }}>Relação de esquadrias de alumínio</Text>
            <Text style={{ color: COR.suave, marginTop: 2 }}>
              Cliente {projeto.cliente} · Orçamento {projeto.numeroOrcamento} · {formatarData(geradoEm.toISOString())}
            </Text>
          </View>
        </View>

        <View style={s.resumo}>
          <View>
            <Text style={s.numero}>{naRelacao.length}</Text>
            <Text style={s.rotuloResumo}>itens na relação</Text>
          </View>
          <View>
            <Text style={s.numero}>{unidades}</Text>
            <Text style={s.rotuloResumo}>unidades</Text>
          </View>
          <View>
            <Text style={[s.numero, conferir ? { color: COR.estimado } : {}]}>{conferir}</Text>
            <Text style={s.rotuloResumo}>com dado estimado ou a conferir</Text>
          </View>
          <View style={{ flex: 1, justifyContent: "center" }}>
            <Text style={{ color: COR.suave }}>{grupos.map((g) => `${ROTULO_TIPO[g.tipo]}: ${g.itens.length}`).join("   ·   ")}</Text>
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
          <Text render={({ pageNumber, totalPages }) => `Amancio Scan · página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
