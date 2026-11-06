// @ts-check
const { test, expect } = require('@playwright/test');

const HOME = 'https://www.wook.pt/';
const DEFAULT_PASSWORD = 'Teste@1234';
const DEFAULT_NAME = 'Teste QTS';
const TC01_EMAIL = 'qts.wook.teste@exemplo.com';

// O registo rápido atual da Wook não apresenta o campo Nome indicado no Excel.

const S = {
  cookies: /aceitar|accept/i,
  customerMenu: 'Menu Cliente',
  loginLink: 'login',
  loginEmail: /endereço de email/i,
  loginPassword: /^password/i,
  createAccount: /registe-se aqui/i,
  registerHeading: /novo registo/i,
  activationHeading: /recebemos o seu pedido de registo/i,
  activationInstructions: /ative a sua conta através do e-mail de confirmação/i,
  email: /endereço de email/i,
  confirmEmail: /confirmar endereço de email/i,
  password: /password/i,
  confirm: /confirmar - criar conta/i,
  registrationNotice: /verifique na sua caixa de correio para ativar a sua conta/i,
  existingAccountHint: /caso já tenha uma conta registada/i,
  existingAccountLink: /aceder à sua conta/i,
};

const REQUIRED_FIELD_CASES = [
  { id: '#1', name: '', email: '', password: '', terms: false },
  { id: '#2', name: '', email: 'qts.t3a@exemplo.com', password: DEFAULT_PASSWORD, terms: true },
  { id: '#3', name: DEFAULT_NAME, email: '', password: DEFAULT_PASSWORD, terms: true },
  { id: '#4', name: DEFAULT_NAME, email: 'qts.t3b@exemplo.com', password: '', terms: true },
  { id: '#5', name: DEFAULT_NAME, email: 'qts.t3c@exemplo.com', password: DEFAULT_PASSWORD, terms: false },
];

const INVALID_EMAILS = [
  { id: '#1', email: 'utilizador.semarroba.pt' },
  { id: '#2', email: 'utilizador@' },
  { id: '#3', email: '@exemplo.pt' },
];

const PASSWORD_CASES = [
  { id: '#1', email: 'qts.t5a@exemplo.com', password: 'Ab@1234', valid: false },
  { id: '#2', email: 'qts.t5b@exemplo.com', password: 'Ab@12345', valid: false },
  { id: '#3', email: 'qts.t5c@exemplo.com', password: 'Ab@12345678', valid: true },
  { id: '#4', email: 'qts.t5c@exemplo.com', password: 'ab@12345678', valid: false },
  { id: '#5', email: 'qts.t5c@exemplo.com', password: 'AB@12345678', valid: false },
];

const NAME_CASES = [
  { id: '#1', name: 'A', email: 'qts.t6a@exemplo.com', description: 'nome com 1 caractere ("A")' },
  { id: '#2', name: 'João Pedro da Silva-Sá', email: 'qts.t6b@exemplo.com', description: 'acentos e hífen são aceites' },
  { id: '#3', name: '<b>Teste</b>123', email: 'qts.t6c@exemplo.com', description: 'HTML no nome é rejeitado ou sanitizado e nunca executado' },
];

/** @typedef {{ email: string, password: string, terms: boolean }} RegistrationData */

/** @param {import('@playwright/test').Page} page */
async function openRegisterForm(page) {
  await page.goto(HOME);

  const cookies = page.getByRole('button', { name: S.cookies }).first();
  if (await cookies.isVisible({ timeout: 5000 }).catch(() => false)) {
    await cookies.click();
  }

  await page.getByRole('button', { name: S.customerMenu }).click();
  await page.getByRole('link', { name: S.loginLink }).click();
  await expect(loginEmailField(page)).toBeVisible();
  await expect(loginPasswordField(page)).toBeVisible();

  await page.getByRole('link', { name: S.createAccount }).first().click();
  await expect(page.getByRole('heading', { name: S.registerHeading })).toBeVisible();
  await expect(emailField(page)).toBeVisible();
  await expect(confirmEmailField(page)).toBeVisible();
  await expect(passwordField(page)).toBeVisible();
}

/** @param {import('@playwright/test').Page} page */
function loginEmailField(page) {
  return page.getByRole('textbox', { name: S.loginEmail });
}

/** @param {import('@playwright/test').Page} page */
function loginPasswordField(page) {
  return page.getByRole('textbox', { name: S.loginPassword });
}

/** @param {import('@playwright/test').Page} page */
function emailField(page) {
  return page.getByRole('textbox', { name: S.email }).first();
}

/** @param {import('@playwright/test').Page} page */
function confirmEmailField(page) {
  return page.getByRole('textbox', { name: S.confirmEmail });
}

/** @param {import('@playwright/test').Page} page */
function passwordField(page) {
  return page.getByRole('textbox', { name: S.password }).first();
}

/** @param {import('@playwright/test').Page} page */
function termsCheckbox(page) {
  return page.getByRole('checkbox').first();
}

/** @param {import('@playwright/test').Page} page */
function confirmButton(page) {
  return page.getByRole('button', { name: S.confirm });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {RegistrationData} data
 */
async function fillAndSubmit(page, { email, password, terms }) {
  const emailInput = emailField(page);
  const confirmEmailInput = confirmEmailField(page);
  const passwordInput = passwordField(page);
  const termsInput = termsCheckbox(page);

  await emailInput.fill(email);
  await expect(emailInput).toHaveValue(email);

  await confirmEmailInput.fill(email);
  await expect(confirmEmailInput).toHaveValue(email);

  await passwordInput.fill(password);
  await expect(passwordInput).toHaveAttribute('type', 'password');

  if ((await termsInput.isChecked()) !== terms) {
    await termsInput.press('Space');
  }
  await expect(termsInput).toBeChecked({ checked: terms });

  await confirmButton(page).click();
}

/** @param {import('@playwright/test').Page} page */
async function expectRegistrationFormVisible(page) {
  await expect(confirmButton(page)).toBeVisible();
}

/** @param {import('@playwright/test').Page} page */
async function expectExistingAccountNotice(page) {
  const notice = page.getByRole('alert').filter({ hasText: S.registrationNotice });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText(S.existingAccountHint);
  await expect(notice.getByRole('link', { name: S.existingAccountLink })).toHaveAttribute('href', '/Login');
}

/** @param {import('@playwright/test').Page} page */
async function expectActivationRequest(page) {
  const notice = page.getByRole('alert')
    .filter({ hasText: S.registrationNotice });

  await expect(notice).toBeVisible();
  await expect(notice).toContainText(/ativar a sua conta/i);
}

test.describe.configure({ mode: 'serial' });

test.describe('RF02 - Registo na Wook', () => {
  test('REG-TC01: Registo com dados válidos', async ({ page }) => {
    await openRegisterForm(page);
    await fillAndSubmit(page, {
      email: TC01_EMAIL,
      password: DEFAULT_PASSWORD,
      terms: true,
    });
    await expectActivationRequest(page);
  });

  test('REG-TC02: Registo com email já registado', async ({ page }) => {
    await openRegisterForm(page);
    await fillAndSubmit(page, {
      email: TC01_EMAIL,
      password: DEFAULT_PASSWORD,
      terms: true,
    });
    // Wook uses the same non-disclosing activation notice for registered emails.
    await expectExistingAccountNotice(page);
    await expectRegistrationFormVisible(page);
  });

  test.describe('REG-TC03: Campos obrigatórios em falta', () => {
    for (const testCase of REQUIRED_FIELD_CASES) {
      test(`dados ${testCase.id}`, async ({ page }) => {
        test.skip(
          testCase.id === '#2',
          'O formulário atual da Wook não tem campo Nome; este caso do Excel não é reproduzível.',
        );
        await openRegisterForm(page);
        await fillAndSubmit(page, {
          email: testCase.email,
          password: testCase.password,
          terms: testCase.terms,
        });
        await expectRegistrationFormVisible(page);
      });
    }
  });

  test.describe('REG-TC04: Email com formato inválido', () => {
    for (const testCase of INVALID_EMAILS) {
      test(`dados ${testCase.id}: ${testCase.email}`, async ({ page }) => {
        await openRegisterForm(page);
        await fillAndSubmit(page, {
          email: testCase.email,
          password: DEFAULT_PASSWORD,
          terms: true,
        });
        await expectRegistrationFormVisible(page);
      });
    }
  });

  test.describe('REG-TC05: Validação da password', () => {
    for (const testCase of PASSWORD_CASES) {
      test(`dados ${testCase.id}: ${testCase.password} -> ${testCase.valid ? 'aceite' : 'rejeitada'}`, async ({ page }) => {
        await openRegisterForm(page);
        await fillAndSubmit(page, {
          email: testCase.email,
          password: testCase.password,
          terms: true,
        });
        if (testCase.valid) await expectActivationRequest(page);
        else await expectRegistrationFormVisible(page);
      });
    }
  });

  test.describe('REG-TC06: Campo nome - limites e caracteres especiais', () => {
    for (const testCase of NAME_CASES) {
      test(`dados ${testCase.id}: ${testCase.description}`, async () => {
        test.skip(true, 'O formulário atual da Wook não tem campo Nome.');
      });
    }
  });
});