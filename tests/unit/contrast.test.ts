import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// WCAG 2.x contrast for every text/background pair the UI uses, in both themes. AA = 4.5:1.
const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Block ${selector} not found`);
  return css.slice(start, css.indexOf('\n}', start));
}

function parse(source: string): Record<string, string> {
  return Object.fromEntries(
    [...source.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], (m[2] ?? '').trim()]),
  );
}

const light = parse(block(':root'));
const themes = {
  light,
  dark: { ...light, ...parse(block(":root[data-theme='dark']")) },
};

function resolve(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Token ${name} not found`);
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  return ref?.[1] ? resolve(tokens, ref[1]) : value;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const backgrounds = ['--color-bg', '--color-surface', '--color-sunken'];
const textOnPaper = [
  '--color-text',
  '--color-text-muted',
  '--color-danger',
  '--accent-text',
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
  ['--avatar-ink', '--person-ian'],
  ['--avatar-ink', '--person-luna'],
  ['--avatar-ink', '--person-indi'],
  ['--color-text-inverse', '--color-text'],
  ['--accent-ink', '--accent'],
];

const pairs: [string, string][] = [
  ...textOnPaper.flatMap((fg) => backgrounds.map((bg): [string, string] => [fg, bg])),
  ...onTint,
];

describe.each(Object.entries(themes))('%s theme contrast (WCAG AA, 4.5:1)', (_, tokens) => {
  it.each(pairs)('%s on %s', (fg, bg) => {
    expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it('faint text is at least 3:1 (non-text / large text only)', () => {
    const ratio = contrast(resolve(tokens, '--color-text-faint'), resolve(tokens, '--color-bg'));
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
