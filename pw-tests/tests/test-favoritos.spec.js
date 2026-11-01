const { test, expect } = require("@playwright/test");
const {
  BASE_URL, PRODUTO, SEL, goHome, login, openFavorites, openProduct,
  openWishlist, ensureFavorite,
} = require("./helpers");

test.describe("Favoritos - Wook", () => {
  test.describe.configure({ timeout: 60_000 });

  test("FAV-TC01 - Adicionar favorito com sessão", async ({ page }) => {
    await goHome(page);
    await login(page);
    await openProduct(page, PRODUTO);
    const title = (await page.locator(SEL.productTitle).first().innerText()).trim();
    await ensureFavorite(page);
    await openFavorites(page);
    await openWishlist(page);
    await expect(
      page.getByText(new RegExp(escapeRegExp(title.slice(0, 20)), "i")).first(),
    ).toBeVisible();
  });

  test("FAV-TC02 - Adicionar favorito sem sessão", async ({ page }) => {
    await page.context().clearCookies();
    await goHome(page);
    await openProduct(page, PRODUTO);
    await page.locator(SEL.favIcon).first().click();
    await expect(
      page.locator('input[type="email"]:visible, [role="dialog"]:visible').first(),
    ).toBeVisible();
  });

  test("FAV-TC03 - Remover favorito e deixar lista vazia", async ({ page }) => {
    await goHome(page);
    await login(page);
    await openProduct(page, PRODUTO);
    const productUrl = page.url();
    await ensureFavorite(page);
    await openFavorites(page);
    const listUrl = await openWishlist(page);
    expect(await page.locator(SEL.favItem).count()).toBeGreaterThanOrEqual(1);
    await page.locator(SEL.favRemove).first().click();
    await page.goto(productUrl);
    await expect(page.locator(SEL.favIcon).first()).toHaveAttribute(
      "aria-label", "adicionar à lista de desejos",
    );
    await page.goto(`${BASE_URL}${listUrl}`);
    await expect(page.locator(SEL.favItem)).toHaveCount(0);
  });
});

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
