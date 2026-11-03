import { expect, test, type Page } from '@playwright/test';
import { E2E_EDITOR_EMAIL, E2E_LOGOUT_EMAIL, E2E_OUTSIDER_EMAIL } from './global-setup';

// Needs the Auth + Firestore emulators (npm run test:e2e starts them).
const password = () => process.env.E2E_PASSWORD ?? '';

async function logIn(page: Page, email = E2E_EDITOR_EMAIL) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password());
  await page.getByRole('button', { name: 'Log in' }).click();
}

const accountButton = (page: Page) =>
  page
    .locator('.site-header')
    .first()
    .getByRole('button', { name: /^Account:/ });

test.describe('session auth', () => {
  test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 900,
    'account menu flow is tested on desktop',
  );

  test('editor page redirects to login, then back to `next` after login', async ({ page }) => {
    await page.goto('/dev/ui');
    await expect(page).toHaveURL(/\/login\?next=%2Fdev%2Fui$/);
    await logIn(page);
    await expect(page).toHaveURL(/:\d+\/dev\/ui$/);
    await expect(accountButton(page)).toBeVisible();
  });

  test('session survives a refresh, and logout ends it', async ({ page }) => {
    await page.goto('/login?next=/');
    await logIn(page, E2E_LOGOUT_EMAIL);
    await expect(page).toHaveURL(/:\d+\/$/); // exactly the homepage, not /login?next=/
    await page.reload();
    await expect(accountButton(page)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log time' }).first()).toBeVisible();

    await accountButton(page).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('link', { name: 'Team login' }).first()).toBeVisible();
    await page.goto('/dev/ui');
    await expect(page).toHaveURL(/\/login/);
  });

  test('wrong password shows a plain-language error', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    await page.getByLabel('Email').fill(E2E_EDITOR_EMAIL);
    await page.getByLabel('Password').fill('definitely-wrong');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
  });

  test('an account without the editor role gets no session', async ({ page }) => {
    await page.goto('/login');
    await logIn(page, E2E_OUTSIDER_EMAIL);
    await expect(page.getByRole('alert')).toHaveText('This account has no access to the platform.');
    await page.goto('/dev/ui');
    await expect(page).toHaveURL(/\/login/);
  });

  test('a logged-in editor visiting /login is sent on', async ({ page }) => {
    await page.goto('/login?next=/dev/ui');
    await logIn(page);
    await expect(page).toHaveURL(/:\d+\/dev\/ui$/);
    await page.goto('/login?next=/dev/ui');
    await expect(page).toHaveURL(/:\d+\/dev\/ui$/);
  });
});

test.describe('public access', () => {
  for (const path of ['/', '/blog', '/planning', '/time-tracking']) {
    test(`${path} is readable without login and has no edit controls`, async ({ page }) => {
      await page.goto(path);
      await expect(page).not.toHaveURL(/\/login/); // (blog/planning/time pages arrive in Phase 4–5)
      await expect(page.getByRole('link', { name: 'Team login' }).first()).toBeAttached();
      await expect(page.getByRole('link', { name: 'New post' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Log time' })).toHaveCount(0);
    });
  }

  test('session API refuses a forged token', async ({ request }) => {
    const res = await request.post('/api/auth/session', { data: { idToken: 'not-a-token' } });
    expect(res.status()).toBe(401);
  });
});
