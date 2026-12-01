/**
 * Ponta a ponta: renderização real de PDF no Chrome, inclusive página só com imagem
 * (projeto escaneado), e recorte de uma região.
 */
import { expect, test } from "@playwright/test";

test("renderiza as 3 páginas da fixture, inclusive a escaneada, e recorta uma região", async ({ page }) => {
  await page.goto("/");
  const resultado = await page.evaluate(async () => {
    // Importa pelo servidor do Vite (caminho do navegador, não do disco).
    const caminhos = ["/src/lib/pdf/renderizar.ts", "/src/lib/pdf/recortar.ts"];
    const { renderizarPaginas } = (await import(caminhos[0]!)) as typeof import("../../src/lib/pdf/renderizar");
    const { recortar } = (await import(caminhos[1]!)) as typeof import("../../src/lib/pdf/recortar");
    const pdf = await (await fetch("/tests/fixtures/projeto-ficticio.pdf")).blob();
    const paginas = [];
    for await (const p of renderizarPaginas(pdf)) {
      paginas.push({ numero: p.numero, tipo: p.imagem.type, tamanho: p.imagem.size, largura: p.largura, altura: p.altura });
    }
    const primeira = (await renderizarPaginas(pdf).next()).value!;
    const recorte = await recortar(primeira.imagem, [100, 100, 400, 500]);
    const bitmap = await createImageBitmap(recorte);
    return { paginas, recorte: { tipo: recorte.type, largura: bitmap.width } };
  });

  expect(resultado.paginas.map((p) => p.numero)).toEqual([1, 2, 3]);
  for (const p of resultado.paginas) {
    expect(p.tipo).toBe("image/webp");
    expect(p.largura).toBe(1600);
    expect(p.tamanho).toBeGreaterThan(1000);
  }
  expect(resultado.recorte.tipo).toBe("image/webp");
  expect(resultado.recorte.largura).toBeGreaterThan(600);
});
