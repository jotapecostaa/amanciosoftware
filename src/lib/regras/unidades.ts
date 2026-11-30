/**
 * Leitura de medidas escritas em texto livre, do jeito que aparecem nos projetos
 * brasileiros ("1,20 x 1,00", "120x100", "1.200 x 1.000 mm", "L=1,50 H=1,20"),
 * sempre convertidas para milímetros.
 */

type Unidade = "mm" | "cm" | "m";

/** Número com vírgula decimal ou ponto de milhar → número JS. */
function lerNumero(texto: string): number {
  if (texto.includes(",")) return Number(texto.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+$/.test(texto)) return Number(texto.replace(/\./g, ""));
  return Number(texto);
}

/**
 * Converte para mm. Sem unidade, decide pela grandeza (esquadria real):
 * menor que 10 é metro, menor que 400 é centímetro, o resto já é milímetro.
 */
function paraMm(valor: number, unidade: Unidade | undefined): number {
  const u = unidade ?? (valor < 10 ? "m" : valor < 400 ? "cm" : "mm");
  const fator = u === "m" ? 1000 : u === "cm" ? 10 : 1;
  return Math.round(valor * fator);
}

// Número que não vem colado em letra (evita pegar o "01" de "J01"), com unidade opcional.
// O "x" fica de fora das letras proibidas porque separa as medidas ("120x100").
const NUMERO_COM_UNIDADE = /(?<![a-wyz\d])(\d+(?:[.,]\d+)*)\s*(mm|cm|m)?(?![a-wyz])/gi;

/** Lê "largura x altura" de um texto. Devolve null se não houver duas medidas. */
export function lerMedida(texto: string): { largura: number; altura: number } | null {
  const achados = [...texto.toLowerCase().matchAll(NUMERO_COM_UNIDADE)];
  if (achados.length < 2) return null;

  const [primeiro, segundo] = achados as [RegExpMatchArray, RegExpMatchArray];
  const unidadeSegundo = segundo[2] as Unidade | undefined;
  // "120 x 210 cm": a unidade no fim vale para as duas medidas.
  const unidadePrimeiro = (primeiro[2] as Unidade | undefined) ?? unidadeSegundo;

  const largura = paraMm(lerNumero(primeiro[1]!), unidadePrimeiro);
  const altura = paraMm(lerNumero(segundo[1]!), unidadeSegundo);
  if (!Number.isFinite(largura) || !Number.isFinite(altura) || largura <= 0 || altura <= 0) return null;
  return { largura, altura };
}
