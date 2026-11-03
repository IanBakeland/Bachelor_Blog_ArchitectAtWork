import { describe, expect, it } from 'vitest';
import { dayToDate, formatDay, toDay, today } from '../../src/lib/time/dates';

describe('Brussels calendar days', () => {
  it('uses the Brussels date, not UTC, around midnight', () => {
    // 23:30 UTC on 3 Nov is already 4 Nov in Brussels (UTC+1 in winter).
    expect(toDay(new Date('2026-11-03T23:30:00Z'))).toBe('2026-11-04');
    // 22:30 UTC on 30 Jun is 00:30 on 1 Jul in Brussels (UTC+2 in summer).
    expect(today(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01');
    expect(toDay(new Date('2026-11-03T10:00:00Z'))).toBe('2026-11-03');
  });

  it('day → Date → day is stable all year', () => {
    for (const day of ['2026-01-01', '2026-03-29', '2026-10-25', '2026-12-31']) {
      expect(toDay(dayToDate(day))).toBe(day);
    }
  });

  it('formats readable dates', () => {
    expect(formatDay('2026-10-28')).toBe('28 Oct 2026');
  });
});
