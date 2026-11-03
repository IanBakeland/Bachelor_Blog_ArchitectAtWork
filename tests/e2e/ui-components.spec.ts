import { expect, test } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';

// /dev/ui is editor-only.
test.use({ storageState: EDITOR_STATE });

// Keyboard behaviour of the interactive UI components on /dev/ui (PLAN 2.3).
test.describe('UI components (keyboard)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dev/ui');
    await expect(page.locator('vite-error-overlay')).toHaveCount(0);
    // Astro removes the ssr attribute once an island has hydrated.
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  });

  test('combobox: create a tag with Enter, remove with Backspace', async ({ page }) => {
    const input = page.getByRole('combobox', { name: 'Tags' });
    await input.focus();
    await input.fill('Interviews');
    await expect(page.getByRole('option', { name: /Create “Interviews”/ })).toBeVisible();
    await input.press('Enter');
    await expect(page.getByRole('button', { name: 'Remove Interviews' })).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'Tag “Interviews” created' }),
    ).toBeVisible();

    await input.press('Backspace');
    await expect(page.getByRole('button', { name: 'Remove Interviews' })).toHaveCount(0);
  });

  test('combobox: arrow keys pick an existing option', async ({ page }) => {
    const input = page.getByRole('combobox', { name: 'Tags' });
    await input.focus();
    await input.fill('res');
    await input.press('ArrowDown');
    await input.press('ArrowUp');
    await input.press('Enter');
    await expect(page.getByRole('button', { name: 'Remove Research' })).toBeVisible();
  });

  test('dialog opens with focus inside and closes with Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'Open dialog' }).click();
    const dialog = page.getByRole('dialog', { name: 'Log time' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('confirm dialog focuses Cancel first (safe default)', async ({ page }) => {
    await page.getByRole('button', { name: 'Delete entry…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete this time entry?' });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  });

  test('theme toggle switches and remembers the theme', async ({ page }) => {
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await page.locator('[data-theme-toggle]').first().click();
    await expect(html).not.toHaveAttribute('data-theme', before ?? '');
    const after = await html.getAttribute('data-theme');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', after ?? '');
  });
});

test('mobile menu opens from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menuButton = page.locator('.site-header').first().getByRole('button', { name: 'Menu' });
  await menuButton.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.locator('.menu-panel').first().getByRole('link', { name: 'Blog' }),
  ).toBeVisible();
});
