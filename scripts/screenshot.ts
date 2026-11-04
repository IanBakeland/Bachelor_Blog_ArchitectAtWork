// Screenshots a page at 1440×900 and 390×844 and reports horizontal overflow + console errors.
// Usage: npx tsx scripts/screenshot.ts <url> <out-prefix> [light|dark] [widths, default 1440,390]
// (dev server must be running)
import { chromium } from '@playwright/test';

const [url, out, scheme = 'light', widthList = '1440,390'] = process.argv.slice(2);
if (!url || !out || (scheme !== 'light' && scheme !== 'dark')) {
  throw new Error('Usage: tsx scripts/screenshot.ts <url> <out-prefix> [light|dark]');
}

const browser = await chromium.launch();
const heights: Record<number, number> = { 1440: 900, 1024: 768, 768: 1024, 390: 844 };
for (const width of widthList.split(',').map(Number)) {
  const height = heights[width] ?? 900;
  // AUTH_STATE=test-results/.auth/editor.json screenshots editor-only pages (session from the e2e setup).
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: scheme,
    // Scroll-driven reveals only finish in the real viewport; reduced motion shows every section.
    reducedMotion: 'reduce',
    storageState: process.env.AUTH_STATE || undefined,
  });
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() =>
    [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
  );
  broken.forEach((src) => errors.push(`broken image ${src}`));
  // Astro/Vite show render errors as an overlay element, not a console error.
  if (await page.locator('vite-error-overlay').count())
    errors.push('vite-error-overlay is showing');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  await page.screenshot({ path: `${out}-${width}.png`, fullPage: true });
  console.log(`${width}px: overflow ${overflow}px, console errors ${errors.length}`, errors);
}
await browser.close();
