// Screenshots a page at 1440×900 and 390×844 and reports horizontal overflow + console errors.
// Usage: npx tsx scripts/screenshot.ts <url> <out-prefix>   (dev server must be running)
import { chromium } from '@playwright/test';

const [url, out] = process.argv.slice(2);
if (!url || !out) throw new Error('Usage: tsx scripts/screenshot.ts <url> <out-prefix>');

const browser = await chromium.launch();
for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  await page.screenshot({ path: `${out}-${width}.png`, fullPage: true });
  console.log(`${width}px: overflow ${overflow}px, console errors ${errors.length}`, errors);
}
await browser.close();
