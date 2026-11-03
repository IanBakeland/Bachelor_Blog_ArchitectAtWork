import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// WCAG 2.x contrast for every text/background pair the UI uses. AA body text = 4.5:1.
const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = Object.fromEntries(
  [...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]),
);

function tok(name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Token ${name} not found in tokens.css`);
  return value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const backgrounds = ['--p-paper', '--p-paper-raised', '--p-paper-sunken'];
const textOnPaper = [
  '--p-ink',
  '--p-ink-muted',
  '--color-danger',
  '--cat-ux',
  '--cat-design',
  '--cat-development',
  '--status-not-started',
  '--status-in-progress',
  '--status-done',
];
const onTint: [string, string][] = [
  ['--cat-ux', '--cat-ux-tint'],
  ['--cat-design', '--cat-design-tint'],
  ['--cat-development', '--cat-development-tint'],
  ['--status-not-started', '--status-not-started-tint'],
  ['--status-in-progress', '--status-in-progress-tint'],
  ['--status-done', '--status-done-tint'],
  ['--color-danger', '--color-danger-tint'],
  ['--tag-stone-ink', '--tag-stone'],
  ['--tag-sand-ink', '--tag-sand'],
  ['--tag-sage-ink', '--tag-sage'],
  ['--tag-sky-ink', '--tag-sky'],
  ['--tag-lilac-ink', '--tag-lilac'],
  ['--tag-rose-ink', '--tag-rose'],
  ['--p-white', '--person-ian'],
  ['--p-white', '--person-luna'],
  ['--p-white', '--person-indi'],
  ['--p-paper', '--p-ink'],
];

const pairs: [string, string][] = [
  ...textOnPaper.flatMap((fg) => backgrounds.map((bg): [string, string] => [fg, bg])),
  ...onTint,
];

describe('token contrast (WCAG AA, 4.5:1)', () => {
  it.each(pairs)('%s on %s', (fg, bg) => {
    expect(contrast(tok(fg), tok(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it('faint ink is at least 3:1 (non-text / large text only)', () => {
    expect(contrast(tok('--p-ink-faint'), tok('--p-paper'))).toBeGreaterThanOrEqual(3);
  });
});
