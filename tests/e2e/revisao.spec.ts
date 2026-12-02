/**
 * Ponta a ponta: tela de revisão (lista, edição, categorias, atalhos, celular).
 */
import { expect, test } from "@playwright/test";
import { criarProjetoDemonstracao } from "./ajudantes";

test("lista os itens, mostra o que está fora da relação e a origem no projeto", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  for (const codigo of ["J01", "J02", "P01", "P02"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^${codigo}\\b`) })).toBeVisible();
  }
  await expect(page.getByText("3 na relação")).toBeVisible();
  await expect(page.getByRole("button", { name: /^P02/ })).toContainText("Fora da relação");
  // o visor mostra a página de origem do item selecionado
  await expect(page.getByRole("img", { name: /projeto-ficticio\.pdf, página 1/ }).first()).toBeVisible();
});

test("editar a medida marca o campo como Editado", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  const largura = page.getByLabel("Largura (mm)");
  await largura.fill("1250");
  await largura.blur();
  await expect(page.getByRole("group", { name: "Medida" }).getByText("Editado")).toBeVisible();
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText("1.250 × 1.000 mm");
});

test("tirar uma categoria inteira da relação atualiza a contagem", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /Porta de correr/, pressed: true }).click();
  await expect(page.getByText("2 na relação")).toBeVisible();
  await expect(page.getByRole("button", { name: /^P01/ })).toContainText("Fora da relação");
});

test("atalhos: J desce para o próximo item, X tira da relação", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.locator("body").press("Escape");
  await page.keyboard.press("j");
  await expect(page.getByRole("button", { name: /^J02/ })).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("x");
  await expect(page.getByText("2 na relação")).toBeVisible();
});

test("no celular (375px) vira abas Itens | Página, sem rolagem lateral", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await criarProjetoDemonstracao(page);
  await expect(page.getByRole("tab", { name: "Itens" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Página" }).click();
  await expect(page.getByRole("img", { name: /projeto-ficticio\.pdf, página/ }).first()).toBeVisible();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBe(0);
});

test("item sem medida: digitar largura e depois altura salva a medida", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: "Adicionar item" }).click();
  const grupo = page.getByRole("group", { name: "Medida" });
  await grupo.getByLabel("Largura (mm)").fill("900");
  await grupo.getByLabel("Largura (mm)").blur();
  await grupo.getByLabel("Altura (mm)").fill("2100");
  await grupo.getByLabel("Altura (mm)").blur();
  await expect(page.getByRole("button", { name: /^Sem código/ })).toContainText("900 × 2.100 mm");
});

test("Suprema avaliada pelo diagrama do catálogo, com perfis e página", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click(); // janela de correr 2 folhas 1200 × 1000
  await expect(page.getByText(/Atende: Janela de correr 2 folhas \(SU-0040\/0041\/0102\), aguenta até 150 kg\/m²/)).toBeVisible();
  await expect(page.getByText(/pág\. 20/)).toBeVisible();
});

test("régua: calibra numa cota conhecida e mede a janela por regra de três", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.getByRole("button", { name: "Medir com a régua" }).click();

  const area = page.getByTestId("area-pagina");
  await area.scrollIntoViewIfNeeded();
  const caixa = (await area.boundingBox())!;
  const arrastar = async (de: number, ate: number) => {
    const y = caixa.y + Math.min(caixa.height * 0.3, 120); // dentro da tela
    await page.mouse.move(caixa.x + caixa.width * de, y);
    await page.mouse.down();
    await page.mouse.move(caixa.x + caixa.width * ate, y, { steps: 5 });
    await page.mouse.up();
  };

  // 1. Escala: 40% da largura da página = parede de 4,00 m
  await arrastar(0.1, 0.5);
  await page.getByLabel("Quanto mede essa cota?").fill("4,00");
  await page.getByRole("button", { name: "Definir escala" }).click();

  // 2. Medir: 15% da largura = 1.500 mm (± arredondamento do mouse)
  await expect(page.getByText("2. Medir.")).toBeVisible();
  await arrastar(0.1, 0.25);
  await expect(page.getByText(/≈ 1\.[45]\d0 mm/)).toBeVisible();
  await page.getByRole("button", { name: "Usar como largura" }).click();

  await expect(page.getByText(/J01: largura 1\.[45]\d0 mm pela régua/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText(/1\.[45]\d0 × 1\.000 mm/);
  await expect(page.getByRole("group", { name: "Medida" }).getByText(/medida com a régua/i)).toBeVisible();
});

test("modelo aparece no formato do W.Vetro na lista", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await expect(page.getByRole("button", { name: /^J01/ })).toContainText("JANELA DE CORRER 02 FOLHAS");
  await expect(page.getByRole("button", { name: /^J02/ })).toContainText("MAXIM-AR 01 FOLHA");
});

test("corrigir o modelo guarda a correção para as próximas análises (Ajustes mostra)", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  const modelo = page.getByLabel("Modelo", { exact: true });
  await modelo.fill("JANELA DE CORRER 04 FOLHAS | 02 FIXAS LATERAIS");
  await modelo.blur();
  await expect(page.getByText("Correção guardada")).toBeVisible();
  await expect(page.getByRole("img", { name: /Desenho do modelo: JANELA DE CORRER 04 FOLHAS \| 02 FIXAS LATERAIS/ }).first()).toBeVisible();

  await page.goto("/ajustes");
  await expect(page.getByText("O certo: JANELA DE CORRER 04 FOLHAS | 02 FIXAS LATERAIS | PERSIANA INTEGRADA")).toBeVisible();
});

test("analisar de novo: pede confirmação, apaga as edições e lê o projeto outra vez", async ({ page }) => {
  await criarProjetoDemonstracao(page);
  await page.getByRole("button", { name: /^J01/ }).click();
  await page.getByRole("button", { name: "Tirar da relação" }).click();
  await expect(page.getByText("2 na relação")).toBeVisible();
  await page.getByRole("button", { name: "Analisar de novo" }).click();
  await page.getByRole("button", { name: "Apagar itens e ler de novo" }).click();
  await page.waitForURL(/\/analise/);
  await page.waitForURL(/\/revisao/, { timeout: 20_000 });
  await expect(page.getByText("3 na relação")).toBeVisible(); // a J01 voltou: leitura nova
  await expect(page.getByRole("button", { name: /^J0/ })).toHaveCount(2); // sem itens duplicados
});
