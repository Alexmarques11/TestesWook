const { test, expect } = require("@playwright/test");

const HOME = "https://www.wook.pt/";

const S = {
  cookies: /aceitar|accept/i,
  sugestoesExecutadas: /Encontrados \d+ artigos sugeridos/i,
  semSugestoes: /Encontrados 0 artigos sugeridos e 0 autores/i,
  urlResultados: /\/pesquisa/i,
  semResultados:
    /sem resultados|não foram encontrados|nenhum resultado|0 resultados|não encontr/i,
};

const caixa = (page) =>
  page.getByRole("searchbox", { name: "Pesquisar artigo / autor" });
const lupa = (page) =>
  page.getByRole("button", { name: "pesquisar", exact: true });
const estado = (page) =>
  page.getByRole("dialog", { name: "Pesquisa" }).getByRole("status");

const resultados = (page) => page.locator('main a[href*="/livro/"]');

// Reutilizáveis
async function abrirHomepage(page) {
  await page.goto(HOME);

  const cookies = page.getByRole("button", { name: S.cookies }).first();
  if (await cookies.isVisible().catch(() => false)) {
    await cookies.click();
  }

  await expect(page).toHaveURL(/wook\.pt/);

  const abrirPesquisa = page.getByRole("button", { name: "wook procuras?" });
  if (await abrirPesquisa.isVisible()) {
    await abrirPesquisa.click();
  }

  await expect(caixa(page)).toBeVisible();
}

async function escrever(page, termo) {
  const campo = caixa(page);
  await campo.click();
  await expect(campo).toBeFocused();
  await campo.pressSequentially(termo, { delay: 50 });
  await expect(campo).toHaveValue(termo);
}

async function pesquisarComLupa(page, termo) {
  await escrever(page, termo);
  await expect(estado(page)).toContainText(S.sugestoesExecutadas);
  await lupa(page).click();
  await expect(page).toHaveURL(S.urlResultados);
}

test.describe("Pesquisa - Wook", () => {
  test.beforeEach(async ({ page }) => {
    await abrirHomepage(page);
  });

  // PES-TC01 | CA1
  test("PES-TC01 - Pesquisa por título existente", async ({ page }) => {
    await pesquisarComLupa(page, "Os Maias");

    await expect(resultados(page).first()).toBeVisible();

    const primeiros = await resultados(page).evaluateAll((els) =>
      els.slice(0, 5).map((e) => (e.textContent ?? "").toLowerCase()),
    );
    expect(primeiros.some((t) => t.includes("os maias"))).toBeTruthy();

    const cartao = page
      .locator("main li")
      .filter({ has: page.locator('a[href*="/livro/"]') })
      .first();
    await expect(cartao).toContainText(/\d+[,.]\d{2}\s*€/);

    await expect(cartao.locator("img").first()).toBeVisible();

    await resultados(page).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /maias/i,
    );
  });

  // PES-TC02 | CA2
  test("PES-TC02 - Pesquisa por autor", async ({ page }) => {
    await pesquisarComLupa(page, "José Saramago");
    await expect(resultados(page).first()).toBeVisible();
    await expect(page.locator("main")).toContainText(/saramago/i);
  });

  // PES-TC03 | CA3

  test("PES-TC03 - Pesquisa por ISBN", async ({ page }) => {
    await escrever(page, "978-972-0-72725-1");
    await expect(estado(page)).toContainText(S.sugestoesExecutadas);
    await lupa(page).click();

    await expect(page).toHaveURL(/\/livro\//i);

    await expect(
      page.getByRole("heading", { level: 1, name: "Os Maias" }),
    ).toBeVisible();

    await expect(
      page.getByRole("row", { name: /ISBN:.*978-972-0-72725-1/i }),
    ).toBeVisible();
  });

  // PES-TC04 | CA4
  test("PES-TC04 - Pesquisa sem resultados", async ({ page }) => {
    await escrever(page, "xkqzwvj123");

    await expect(estado(page)).toContainText(S.semSugestoes);
    await expect(
      page.getByRole("heading", { name: "ARTIGOS SUGERIDOS" }),
    ).toHaveCount(0);

    await lupa(page).click();
    await expect(page).toHaveURL(S.urlResultados);
    await expect(page.locator("main")).toContainText(S.semResultados);
    await expect(resultados(page)).toHaveCount(0);
  });

  // PES-TC05 | CA5 | Análise de Valor Fronteira (mínimo = 3 caracteres)
  const fronteira = [
    { id: "#1", termo: "", chars: 0, executa: false },
    { id: "#2", termo: "ab", chars: 2, executa: false },
    { id: "#3", termo: "abc", chars: 3, executa: true },
    { id: "#4", termo: "abcd", chars: 4, executa: true },
  ];

  for (const d of fronteira) {
    test(`PES-TC05 ${d.id} - "${d.termo}" (${d.chars} car.) -> ${d.executa ? "pesquisa executada" : "não inicia pesquisa"}`, async ({
      page,
    }) => {
      await escrever(page, d.termo);
      await caixa(page).press("Enter");

      if (d.executa) {
        await expect(page).toHaveURL(S.urlResultados);
        await expect(
          page.getByRole("heading", {
            level: 1,
            name: new RegExp(`RESULTADO\\(S\\) PARA "${d.termo}"`, "i"),
          }),
        ).toBeVisible();
      } else {
        await expect(estado(page)).not.toContainText(/Encontrados/i);
        await expect(
          page.getByRole("heading", { name: "ARTIGOS SUGERIDOS" }),
        ).toHaveCount(0);
        await expect(page).not.toHaveURL(S.urlResultados);
      }
    });
  }

  // PES-TC06 | CA6
  test("PES-TC06 - Pesquisa insensível a maiúsculas e acentos", async ({
    page,
  }) => {
    const variantes = ["eça de queiros", "ECA DE QUEIROS", "Eca de Queiros"];
    const listas = [];

    for (const termo of variantes) {
      await abrirHomepage(page);
      await pesquisarComLupa(page, termo);
      await expect(resultados(page).first()).toBeVisible();
      listas.push(
        await resultados(page).evaluateAll((els) =>
          els.slice(0, 10).map((e) => (e.textContent ?? "").trim()),
        ),
      );
    }

    expect(listas[0].length).toBeGreaterThan(0);
    expect(listas[1]).toEqual(listas[0]);
    expect(listas[2]).toEqual(listas[0]);
  });
});
