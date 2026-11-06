// @ts-check
import { test, expect } from '@playwright/test';

const HOME = 'https://www.wook.pt/';
const LOGIN = 'https://www.wook.pt/login';

const CREDENTIALS = {
    validEmail: process.env.WOOK_EMAIL,
    validPassword: process.env.WOOK_PASSWORD,
    invalidPassword: 'Errada@999',
    unregisteredEmail: 'naoexiste.qts@exemplo.com',
    defaultPassword: 'Teste@1234',
};

const S = {
    cookieReject: 'Rejeitar',
    customerMenu: 'Menu Cliente',
    loginLink: 'login',
    email: /endereço de email/i,
    password: /^password/i,
    submit: /Confirmar - Iniciar sessão/i,
    showPassword: 'Mostrar Password',
    hidePassword: 'Esconder Password',
    loginHeading: /login wook/i,
    loginUrl: /\/login\/?$/,
    loginError: /password|credenciais|inválid/i,
    invalidEmailError: /email|credenciais|inválid/i,
};

const EMPTY_FIELD_CASES = [
    { name: 'email e password vazios', email: '', password: '' },
    { name: 'email vazio', email: '', password: 'Teste@1234' },
    { name: 'password vazia', email: 'qts.wook.teste@exemplo.com', password: '' },
];
const INVALID_EMAIL_CASES = [
    'utilizador.semarroba.pt',
    'utilizador@',
    '@exemplo.pt',
    'utilizador @exemplo.pt',
];

/** @param {import('@playwright/test').Page} page */
async function openLogin(page) {
    await page.goto(LOGIN);
    await dismissCookies(page);
    await expect(page.getByRole('heading', { name: S.loginHeading })).toBeVisible();
}

/** @param {import('@playwright/test').Page} page */
async function dismissCookies(page) {
    const reject = page.getByRole('button', { name: S.cookieReject });
    if (await reject.isVisible()) {
        await reject.click();
    }
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 * @param {string} password
 */
async function fillLogin(page, email, password) {
    await emailField(page).fill(email);
    await passwordField(page).fill(password);
}

/** @param {import('@playwright/test').Page} page */
function emailField(page) {
    return page.getByRole('textbox', { name: S.email });
}

/** @param {import('@playwright/test').Page} page */
function passwordField(page) {
    return page.getByRole('textbox', { name: S.password });
}

/** @param {import('@playwright/test').Page} page */
function submitLogin(page) {
    return page.getByRole('button', { name: S.submit });
}

test.describe('Login Wook', () => {
    test('LOG-TC01 - login com credenciais válidas', async ({ page }) => {
        if (!CREDENTIALS.validEmail || !CREDENTIALS.validPassword) {
            test.skip(true, 'Defina WOOK_EMAIL e WOOK_PASSWORD para executar o login válido.');
            return;
        }

        await page.goto(HOME);
        await dismissCookies(page);
        await expect(page).toHaveTitle(/Livros/);
        await page.getByRole('button', { name: S.customerMenu }).click();
        await page.getByRole('link', { name: S.loginLink }).click();
        await fillLogin(page, CREDENTIALS.validEmail, CREDENTIALS.validPassword);
        await submitLogin(page).click();

        await expect(page).not.toHaveURL(LOGIN);
        await expect(page.getByRole('button', { name: S.customerMenu })).toBeVisible();
    });

    test('LOG-TC02 - login com password errada', async ({ page }) => {
        await openLogin(page);
        await fillLogin(page, 'cruzmoreira1990@gmail.com', CREDENTIALS.invalidPassword);
        await submitLogin(page).click();

        await expect(page).toHaveURL(LOGIN);
        await expect(page.getByRole('alert')).toContainText(S.loginError);
    });

    test('LOG-TC03 - login com email não registado', async ({ page }) => {
        await openLogin(page);
        await fillLogin(page, CREDENTIALS.unregisteredEmail, CREDENTIALS.defaultPassword);
        await submitLogin(page).click();

        await expect(page).toHaveURL(LOGIN);
        await expect(page.getByRole('alert')).toContainText(S.loginError);
    });

    for (const emptyFieldCase of EMPTY_FIELD_CASES) {
        test(`LOG-TC04 - ${emptyFieldCase.name}`, async ({ page }) => {
            await openLogin(page);
            await fillLogin(page, emptyFieldCase.email, emptyFieldCase.password);
            await submitLogin(page).click();

            await expect(page).toHaveURL(S.loginUrl);
            await expect(emailField(page)).toHaveValue(emptyFieldCase.email);
            await expect(passwordField(page)).toHaveValue(emptyFieldCase.password);
        });
    }

    for (const invalidEmail of INVALID_EMAIL_CASES) {
        test(`LOG-TC05 - email inválido: ${invalidEmail}`, async ({ page }) => {
            await openLogin(page);
            await fillLogin(page, invalidEmail, CREDENTIALS.defaultPassword);
            await submitLogin(page).click();

            await expect(page).toHaveURL(LOGIN);
            await expect(page.getByRole('alert')).toContainText(S.invalidEmailError);
        });
    }

    test('LOG-TC06 - password mascarada e mostrar password', async ({ page }) => {
        await openLogin(page);
        const password = passwordField(page);
        await password.fill(CREDENTIALS.defaultPassword);
        await expect(password).toHaveAttribute('type', 'password');

        const showPassword = page.getByRole('button', { name: S.showPassword });
        await showPassword.click();
        await expect(password).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: S.hidePassword }).click();
        await expect(password).toHaveAttribute('type', 'password');
    });
});
