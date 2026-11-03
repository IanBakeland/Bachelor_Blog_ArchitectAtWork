import { expect, test as setup } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { E2E_EDITOR_EMAIL } from './global-setup';

// Log in once through the real form and save the session cookie for editor-only tests.
setup('log in as e2e editor', async ({ page }) => {
  await page.goto('/login?next=/dev/ui');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByLabel('Email').fill(E2E_EDITOR_EMAIL);
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/:\d+\/dev\/ui$/);
  await page.context().storageState({ path: EDITOR_STATE });
});
