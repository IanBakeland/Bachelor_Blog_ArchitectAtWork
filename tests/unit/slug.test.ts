import { describe, expect, it } from 'vitest';
import { slugify } from '../../src/lib/slug';

describe('slugify', () => {
  it.each([
    ['Pitch deck', 'pitch-deck'],
    ['  Week 1.5 ', 'week-1-5'],
    ['Indi Watté', 'indi-watte'],
    ['UX / Research & Ideation!', 'ux-research-ideation'],
    ['---', ''],
    ['ARCHITECT@WORK', 'architect-work'],
  ])('%s → %s', (input, out) => {
    expect(slugify(input)).toBe(out);
  });

  it('respects the max length without a trailing dash', () => {
    expect(slugify('a'.repeat(10) + ' ' + 'b'.repeat(10), 11)).toBe('aaaaaaaaaa');
  });
});
