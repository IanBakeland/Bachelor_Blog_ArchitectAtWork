import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { expect, test, type Page } from '@playwright/test';
import { EDITOR_STATE } from '../../playwright.config';
import { initAdmin } from '../../src/lib/server/admin-init';
import { E2E_EDITOR_EMAIL, E2E_LOGOUT_EMAIL } from './global-setup';

const app = () => initAdmin({ projectId: 'architect-at-work', useEmulators: true });
const db = () => getFirestore(app());
const RUN = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // unique per worker
const islands = (page: Page) => expect(page.locator('astro-island[ssr]')).toHaveCount(0);

test.describe.configure({ mode: 'serial' });

// ---------- Known data in an isolated past range (Jan 2020) ----------
const seeded: string[] = [];
// eslint-disable-next-line no-empty-pattern -- Playwright needs the fixtures object even when unused
test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'desktop') return; // seed once: projects run in parallel on one database
  const auth = getAuth(app());
  const a = (await auth.getUserByEmail(E2E_EDITOR_EMAIL)).uid;
  const b = (await auth.getUserByEmail(E2E_LOGOUT_EMAIL)).uid;
  const now = FieldValue.serverTimestamp();
  await db()
    .doc(`tasks/${RUN}-task`)
    .set({
      title: `${RUN} task`,
      description: '',
      status: 'not_started',
      assigneeIds: [],
      tagIds: [],
      order: 1,
      category: 'design',
      createdBy: a,
      createdAt: now,
      updatedAt: now,
    });
  seeded.push(`tasks/${RUN}-task`);
  const rows: [string, string, number, Record<string, string>][] = [
    [a, '2020-01-06', 90, { category: 'ux' }], // Monday
    [a, '2020-01-07', 30, { taskId: `${RUN}-task` }], // category from task → design
    [b, '2020-01-07', 60, {}], // uncategorised
    [b, '2020-01-15', 45, { category: 'development' }], // next week
    [a, '2020-02-03', 15, { category: 'ux' }], // next month
  ];
  for (const [i, [userId, date, minutes, extra]] of rows.entries()) {
    const id = `${RUN}-${i}`;
    await db()
      .doc(`timeEntries/${id}`)
      .set({
        userId,
        date,
        durationMinutes: minutes,
        description: `${RUN} entry ${i}`,
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
        ...extra,
      });
    seeded.push(`timeEntries/${id}`);
  }
});

test.afterAll(async () => {
  await Promise.all(seeded.map((p) => db().doc(p).delete()));
  const leftovers = await db()
    .collection('timeEntries')
    .where('description', '>=', RUN)
    .where('description', '<', `${RUN}~`)
    .get();
  await Promise.all(leftovers.docs.map((d) => d.ref.delete()));
});

test('every displayed total matches the seeded entries', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'seeded data is checked once');
  await page.goto('/time-tracking?range=custom&from=2020-01-01&to=2020-02-29');
  await islands(page);
  await expect(page.locator('[data-total="team"]')).toHaveText('4h');
  const ids = await Promise.all(
    [E2E_EDITOR_EMAIL, E2E_LOGOUT_EMAIL].map(
      async (e) => (await getAuth(app()).getUserByEmail(e)).uid,
    ),
  );
  await expect(page.locator(`[data-total="${ids[0]}"]`)).toHaveText('2h 15m');
  await expect(page.locator(`[data-total="${ids[1]}"]`)).toHaveText('1h 45m');

  const bars = page.getByRole('list', { name: 'Hours per category' });
  await expect(bars.locator('li', { hasText: 'UX' })).toContainText('1h 45m');
  await expect(bars.locator('li', { hasText: 'Design' })).toContainText('30m');
  await expect(bars.locator('li', { hasText: 'Development' })).toContainText('45m');
  await expect(bars.locator('li', { hasText: 'Uncategorised' })).toContainText('1h');

  const daily = page.locator('table.daily');
  await expect(daily.locator('tr', { hasText: '7 Jan 2020' }).locator('.daily__sum')).toHaveText(
    '1h 30m',
  );
  await expect(daily.locator('tfoot .daily__sum')).toHaveText('4h');

  await page.getByText('Show as table').click();
  const chartTable = page.locator('.chart__table table');
  const day = (label: string) =>
    chartTable
      .locator('tr')
      .filter({ has: page.locator('th', { hasText: new RegExp(`^${label}$`) }) });
  await expect(day('6 Jan 2020').locator('td').last()).toHaveText('1h 30m');
  await expect(day('7 Jan 2020').locator('td').last()).toHaveText('1h 30m');
  await expect(day('15 Jan 2020').locator('td').last()).toHaveText('45m');
  await expect(chartTable.locator('tbody tr')).toHaveCount(4); // only days with time are listed
  // 1 Jan – 29 Feb: one bar slot per day, empty days included.
  await expect(page.locator('.chart svg')).toHaveAttribute('aria-label', /Hours per day.*60 days/);

  await page
    .locator('.time__filters')
    .getByLabel('Team member')
    .selectOption(ids[1] ?? '');
  await expect(page.locator('[data-total="team"]')).toHaveText('1h 45m');
  await expect(page).toHaveURL(new RegExp(`member=${ids[1]}`));
});

test('visitors see the overview read-only and can export CSV', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'seeded data is checked once');
  await page.goto('/time-tracking?range=custom&from=2020-01-01&to=2020-02-29');
  await islands(page);
  await expect(page.getByRole('button', { name: 'Log time' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete entry' })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const fs = await import('node:fs/promises');
  const csv = await fs.readFile(await (await download).path(), 'utf8');
  expect(csv.split('\r\n')[0]).toBe('date,member,minutes,hours,category,post,task,description');
  expect(csv).toContain(`2020-01-07,E2E Editor,30,0.50,design,,${RUN} task,${RUN} entry 1`);
  expect(csv.trim().split('\r\n')).toHaveLength(6);
});

test.describe('as editor', () => {
  test.use({ storageState: EDITOR_STATE });
  test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 900,
    'header button flow is checked on desktop',
  );

  test('log time from any page in three interactions', async ({ page }) => {
    await page.goto('/blog');
    await islands(page);
    await page.locator('.site-header').first().getByRole('link', { name: 'Log time' }).click(); // 1
    await expect(page.getByRole('dialog', { name: 'Log time' }).getByLabel('Hours')).toBeFocused();
    await page.keyboard.type('2'); // 2: hours field has focus
    await page.getByLabel('What did you do?').fill(`${RUN} quick`); // (optional description)
    await page.keyboard.press('Enter'); // 3
    await expect(page.getByRole('status').filter({ hasText: 'Logged 2h' })).toBeVisible();
    await expect(page).toHaveURL(/\/blog$/); // stayed on the page
    const snap = await db()
      .collection('timeEntries')
      .where('description', '==', `${RUN} quick`)
      .get();
    expect(snap.size).toBe(1);
    expect(snap.docs[0]?.get('durationMinutes')).toBe(120);
  });

  test('add, edit and delete update the totals without a reload', async ({ page }) => {
    await page.goto('/time-tracking?range=custom&from=2020-03-01&to=2020-03-31');
    await islands(page);
    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await expect(page.getByText('No time logged in this period')).toBeVisible();

    await page.keyboard.press('t'); // shortcut
    const dialog = page.getByRole('dialog', { name: 'Log time' });
    await expect(dialog.getByLabel('Hours')).toBeFocused();
    await page.keyboard.type('1');
    await dialog.getByLabel('Minutes').fill('30');
    await dialog.getByLabel('Date').fill('2020-03-10');
    await dialog.getByLabel('What did you do?').fill(`${RUN} added`);
    await dialog.getByRole('button', { name: 'Log time' }).click();
    await expect(page.locator('[data-total="team"]')).toHaveText('1h 30m');

    // The entry list shows every entry, so act on the one this test created.
    const row = page.locator('.entry', { hasText: `${RUN} added` });
    await row.getByRole('button', { name: 'Edit entry' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit time entry' });
    await edit.getByLabel('Hours').fill('0');
    await edit.getByLabel('Minutes').fill('45');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.locator('[data-total="team"]')).toHaveText('45m');

    await row.getByRole('button', { name: 'Delete entry' }).click();
    const confirm = page.getByRole('dialog', { name: 'Delete this time entry?' });
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('[data-total="team"]')).toHaveText('0m');
    expect(
      await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload),
    ).toBe(true);
  });

  test('log the same time for several people at once', async ({ page }) => {
    // E2E accounts are inactive (hidden from pickers), so add a short-lived active teammate.
    const mate = `${RUN}-mate`;
    await db()
      .doc(`users/${mate}`)
      .set({
        displayName: 'Mate',
        fullName: `${RUN} Mate`,
        thesisRole: 'UX',
        role: 'editor',
        initials: 'MA',
        color: 'luna',
        active: true,
        order: 999,
      });
    seeded.push(`users/${mate}`);
    await page.goto('/time-tracking');
    await islands(page);
    await page.locator('.time__actions').getByRole('button', { name: 'Log time' }).click();
    const dialog = page.getByRole('dialog', { name: 'Log time' });
    await expect(dialog.getByLabel('Hours')).toBeFocused();
    await page.keyboard.type('1');
    await dialog.getByLabel('What did you do?').fill(`${RUN} together`);
    await dialog.getByText('Person, post, task and category').click();
    const people = dialog.getByRole('combobox', { name: 'Team members' });
    await people.fill(`${RUN} Mate`);
    await people.press('Enter');
    await expect(dialog.getByRole('button', { name: `Remove ${RUN} Mate` })).toBeVisible();
    await people.press('Escape');
    await dialog.getByRole('button', { name: 'Log time' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Logged 1h for 2 people' }),
    ).toBeVisible();
    const snap = await db()
      .collection('timeEntries')
      .where('description', '==', `${RUN} together`)
      .get();
    // One shared entry (not one per person); userId = first person, for older code.
    const me = (await getAuth(app()).getUserByEmail(E2E_EDITOR_EMAIL)).uid;
    expect(snap.size).toBe(1);
    const saved = snap.docs[0];
    expect([...(saved?.get('userIds') as string[])].sort()).toEqual([me, mate].sort());
    expect(saved?.get('userId')).toBe((saved?.get('userIds') as string[])[0]);
    expect(saved?.get('durationMinutes')).toBe(60);
    const row = page.locator(`[data-entry="${saved?.id}"]`);
    await expect(row).toContainText(`${RUN} Mate`);
    await expect(row).toContainText('1h each');
  });

  test('a future date needs confirmation', async ({ page }) => {
    await page.goto('/time-tracking');
    await islands(page);
    await page.locator('.time__actions').getByRole('button', { name: 'Log time' }).click();
    const dialog = page.getByRole('dialog', { name: 'Log time' });
    await expect(dialog.getByLabel('Hours')).toBeFocused();
    await page.keyboard.type('1');
    await dialog.getByLabel('Date').fill('2099-01-01');
    await dialog.getByLabel('What did you do?').fill(`${RUN} future`);
    await dialog.getByRole('button', { name: 'Log time' }).click();
    await expect(dialog.getByRole('alert')).toContainText('is in the future');
    await dialog.getByRole('button', { name: 'Yes, log it' }).click();
    await expect(dialog).toBeHidden();
    expect(
      (await db().collection('timeEntries').where('description', '==', `${RUN} future`).get()).size,
    ).toBe(1);
  });
});

test('anonymous visitors cannot call the time actions', async ({ request }) => {
  const entry = { userIds: ['x'], date: '2020-01-01', durationMinutes: 10, description: '' };
  expect((await request.post('/_actions/timeEntries.create', { data: entry })).status()).toBe(401);
  expect(
    (await request.post('/_actions/timeEntries.update', { data: { id: 'x', entry } })).status(),
  ).toBe(401);
  expect((await request.post('/_actions/timeEntries.delete', { data: { id: 'x' } })).status()).toBe(
    401,
  );
  expect((await request.post('/_actions/timeEntries.options', { data: {} })).status()).toBe(401);
});
