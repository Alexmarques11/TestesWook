const { test, expect } = require("@playwright/test");

const BASE_URL = "https://www.wook.pt/";
const EMAIL = process.env.WOOK_EMAIL || "cruzmoreira1990@gmail.com";
const PASSWORD = process.env.WOOK_PASSWORD || "Palavrapasse1.";
const PRODUTO = "Os Maias";

const SEL = {
  searchInput:
    'input[type="search"], input[placeholder*="esquis" i], input[name*="search" i]',
  firstResult: 'a[href*="/livro/"]',
  productTitle: "h1",
  accountIcon: 'button[aria-label="Menu Cliente"]',
  loginEmail: 'input[type="email"], input[name*="email" i]',
  loginPassword: 'input[type="password"]',
  favIcon: 'button[aria-label="adicionar à lista de desejos"]',
  favItem: 'a[href*="/livro/"]',
  favRemove:
    '[aria-label*="remover" i], [aria-label*="eliminar" i], [class*="trash" i]',
};

function priceToFloat(text) {
  const match = text.replace(/\u00a0/g, " ").match(/(\d+(?:[.,]\d{1,2})?)/);
  expect(match, `Preço não encontrado em: ${text}`).not.toBeNull();
  return Number.parseFloat(match[1].replace(",", "."));
}

async function goHome(page) {
  await page.goto(BASE_URL);
  const blocked = page.getByRole("heading", {
    name: "Sorry, you have been blocked",
  });
  if (await blocked.isVisible()) {
    test.skip(
      true,
      "O Wook bloqueou o navegador automatizado através do Cloudflare.",
    );
  }
  const cookies = page
    .getByRole("button", { name: /aceitar|accept/i })
    .first();
  if (await cookies.isVisible()) await cookies.click();
  await expect(page).toHaveURL(/wook\.pt/);
}

async function openProduct(page, termo = PRODUTO) {
  const trigger = page
    .getByRole("button", { name: /wook procuras/i })
    .or(page.getByText(/wook procuras/i))
    .or(page.getByPlaceholder("wook procuras?"))
    .locator("visible=true")
    .first();
  await trigger.click();
  const box = page.locator(SEL.searchInput).locator("visible=true").first();
  await box.fill(termo);
  await box.press("Enter");
  await page
    .locator(SEL.firstResult)
    .filter({ hasText: new RegExp(escapeRegExp(termo), "i") })
    .locator("visible=true")
    .first()
    .click();
  await expect(page.locator(SEL.productTitle).first()).toBeVisible();
}

function productTitle(page) {
  return page.locator(SEL.productTitle).first().innerText();
}

async function productPrice(page) {
  const element = page
    .getByText(/^\s*\d+[.,]\d{2}\s*€\s*$/)
    .locator("visible=true")
    .first();
  return priceToFloat(await element.innerText());
}

async function clickBuy(page) {
  await page.getByRole("button", { name: /comprar/i }).first().click();
}

async function addProductToCart(page, termo = PRODUTO) {
  await goHome(page);
  await openProduct(page, termo);
  await clickBuy(page);
  await expect(cartDialog(page)).toBeVisible();
  await expect(cartCounter(page)).toHaveText("1");
}

async function login(page, email = EMAIL, password = PASSWORD) {
  await page.locator(SEL.accountIcon).first().click();
  await page.locator('a[href="/login"]:visible').first().click();
  await page.locator(SEL.loginEmail).first().fill(email);
  const passwordInput = page.locator(SEL.loginPassword).first();
  await passwordInput.fill(password);
  await expect(passwordInput).toHaveAttribute("type", "password");
  await page
    .getByRole("button", { name: /confirmar|entrar/i })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: /^confirmar$|^entrar$/i }),
  ).toHaveCount(0);
}

async function pickOrCreateList(page, name) {
  const confirm = page.getByRole("button", { name: "CONFIRMAR" }).last();
  await expect(confirm).toBeVisible();
  await page.waitForTimeout(1000);
  const dialog = page.getByRole("dialog").filter({ has: confirm }).last();
  const switchControl = dialog.getByRole("switch").first();
  if (await switchControl.count()) {
    if (!(await switchControl.isChecked().catch(() => false))) {
      await switchControl.check({ force: true });
    }
    await expect(switchControl).toBeChecked();
    await page.waitForTimeout(1000);
  } else if (name) {
    await dialog.getByRole("textbox").first().fill(name);
  }
  await confirm.click();
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(5000);
}

async function ensureFavorite(page) {
  const favorite = page.locator(SEL.favIcon).first();
  const productUrl = page.url();
  const classes = (await favorite.getAttribute("class")) || "";
  if (classes.split(/\s+/).includes("adicionado")) {
    if (await hasWishlistItems(page)) return;
    await page.goto(productUrl, { waitUntil: "commit" });
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await page.goto(productUrl, { waitUntil: "commit" });
    await page.waitForTimeout(2000);
    await favorite.click();
    await pickOrCreateList(page);
    await page.waitForTimeout(3000);

    if (await hasWishlistItems(page)) return;
  }

  throw new Error("O favorito não foi persistido na lista de desejos.");
}

async function hasWishlistItems(page) {
  await page.goto(`${BASE_URL}listasdesejos`, {
    waitUntil: "commit",
    timeout: 20_000,
  });
  await expect(
    page.getByRole("heading", { name: /Wook desejo comprar/i }),
  ).toBeVisible();
  const listItems = page
    .getByRole("listitem")
    .filter({ hasText: /\b[1-9]\d*\s+a minha lista de desejos\b/i });

  for (const delay of [0, 1000, 2000, 5000, 5000]) {
    if (delay > 0) await page.waitForTimeout(delay);
    if ((await listItems.count()) > 0) return true;
    await page.reload({ waitUntil: "commit", timeout: 20_000 });
  }
  return false;
}

async function openFavorites(page) {
  await page.goto(`${BASE_URL}listasdesejos`);
  await expect(
    page.getByRole("heading", { name: /Wook desejo comprar/i }),
  ).toBeVisible();
}

async function openWishlist(page) {
  const listItems = page.getByRole("listitem").filter({
    hasText: /\b[1-9]\d*\s+a minha lista de desejos\b/i,
  });
  await expect(listItems.first()).toBeVisible();
  const listItem = listItems.first();
  const list = listItem.locator('a[href^="/listasdesejos/"]').first();
  const href = await list.getAttribute("href");
  expect(href).toBeTruthy();
  const wishlistUrl = `${BASE_URL.replace(/\/$/, "")}${href}`;
  await page.goto(wishlistUrl, { waitUntil: "commit" });
  const products = page.locator('a[href*="/livro/"]');
  await expect
    .poll(
      async () => {
        const count = await products.count();
        if (count === 0) {
          await page.reload({ waitUntil: "commit", timeout: 20_000 });
        }
        return await products.count();
      },
      {
        timeout: 30_000,
        intervals: [500, 1000, 2000, 5000],
        message: "Os artigos da lista de desejos não foram carregados.",
      },
    )
    .toBeGreaterThan(0);
  return href;
}

function cartButton(page) {
  return page.getByRole("button", { name: /Cesto de compras/i });
}
function cartCounter(page) {
  return cartButton(page);
}
function cartDialog(page) {
  return page.getByRole("dialog", { name: "Cesto de Compras" });
}
function cartLines(page) {
  return cartDialog(page).getByRole("listitem");
}
function cartQty(page) {
  return cartDialog(page)
    .getByRole("spinbutton", { name: "Introduza a quantidade" })
    .first();
}
function cartRemove(page) {
  return cartDialog(page)
    .getByRole("button", { name: /Remover artigo/i })
    .first();
}
function totalRegex(value) {
  return new RegExp(`Total\\s*${escapeRegExp(value.toFixed(2))}`);
}
async function openCart(page) {
  if (!(await cartDialog(page).isVisible())) await cartButton(page).click();
  await expect(cartDialog(page)).toBeVisible();
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
  BASE_URL,
  PRODUTO,
  SEL,
  addProductToCart,
  cartCounter,
  cartDialog,
  cartLines,
  cartQty,
  cartRemove,
  clickBuy,
  goHome,
  login,
  openCart,
  openFavorites,
  openProduct,
  openWishlist,
  pickOrCreateList,
  ensureFavorite,
  productPrice,
  productTitle,
  totalRegex,
};
