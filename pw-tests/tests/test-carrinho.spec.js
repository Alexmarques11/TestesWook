const { test, expect } = require("@playwright/test");
const {
  PRODUTO, addProductToCart, cartCounter, cartDialog, cartLines,
  cartQty, cartRemove, clickBuy, goHome, openCart, openProduct,
  productPrice, productTitle, totalRegex,
} = require("./helpers");

test.describe("Carrinho - Wook", () => {
  test("CAR-TC01 - Adicionar produto", async ({ page }) => {
    await goHome(page);
    await openProduct(page, PRODUTO);
    const title = await productTitle(page);
    const price = await productPrice(page);
    await clickBuy(page);
    await expect(cartDialog(page)).toBeVisible();
    await expect(cartCounter(page)).toHaveText("1");
    await openCart(page);
    await expect(cartLines(page)).toHaveCount(1);
    await expect(
      cartLines(page).first().getByRole("link", {
        name: new RegExp(escapeRegExp(title)),
      }),
    ).toBeVisible();
    await expect(cartQty(page)).toHaveValue("1");
    await expect(cartDialog(page)).toContainText(totalRegex(price));
  });

  test("CAR-TC02 - Alterar quantidade", async ({ page }) => {
    await goHome(page);
    await openProduct(page, PRODUTO);
    const price = await productPrice(page);
    await clickBuy(page);
    await openCart(page);
    let previous = "1";
    for (const [value, expected] of [
      ["2", "valid"], ["3", "valid"], ["-1", "rejected"],
      ["abc", "rejected"], ["1000", "limited"], ["0", "removed"],
    ]) {
      const quantity = cartQty(page);
      if (expected === "removed") {
        await cartRemove(page).click();
        await expect(cartLines(page)).toHaveCount(0);
        continue;
      }
      if (value === "abc") {
        await quantity.focus();
        await quantity.pressSequentially(value);
      } else {
        await quantity.fill(value);
      }
      await quantity.press("Enter");
      await quantity.blur();
      if (expected === "valid") {
        await expect(cartCounter(page)).toHaveText(value);
        await expect(cartDialog(page)).toContainText(
          totalRegex(Number(value) * price),
        );
        previous = value;
      } else if (expected === "rejected") {
        await expect(cartQty(page)).toHaveValue(previous);
      } else {
        const current = Number.parseInt(await cartQty(page).inputValue(), 10);
        const stockMessage = page.getByText(/stock|dispon/i);
        expect(
          (current >= 1 && current < 1000) || (await stockMessage.count()) > 0,
        ).toBeTruthy();
      }
    }
  });

  test("CAR-TC03 - Remover produto", async ({ page }) => {
    await addProductToCart(page);
    await openCart(page);
    await expect(cartLines(page)).toHaveCount(1);
    await cartRemove(page).click();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(cartCounter(page)).toHaveText(/^\s*0?\s*$/);
  });
});

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
