/**
 * Imprime o PDF direto: carrega o mesmo arquivo num quadro invisível e abre a
 * janela de impressão. Assim o papel sai igual ao PDF baixado.
 */
export function imprimirPdf(pdf: Blob): void {
  const url = URL.createObjectURL(pdf);
  const quadro = document.createElement("iframe");
  quadro.title = "Impressão da relação";
  quadro.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  quadro.src = url;
  quadro.onload = () => {
    quadro.contentWindow?.focus();
    quadro.contentWindow?.print();
  };
  document.body.appendChild(quadro);
  // Libera depois de um tempo (a janela de impressão segura o arquivo enquanto aberta).
  setTimeout(() => {
    quadro.remove();
    URL.revokeObjectURL(url);
  }, 120_000);
}
