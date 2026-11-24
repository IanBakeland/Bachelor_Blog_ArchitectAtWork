import { describe, expect, it } from 'vitest';
import {
  dailyMatrix,
  entryCategory,
  groupByDay,
  groupByIsoWeek,
  groupByMonth,
  groupByWeek,
  inRange,
  perPerson,
  personMinutes,
  totalMinutes,
  totalsByCategory,
  totalsByUser,
  type EntryLike,
} from '../../src/lib/time/aggregate';
import { formatTime } from '../../src/lib/time/dates';
import { parseDuration } from '../../src/lib/time/duration';
import {
  addDays,
  daysBetween,
  isoWeek,
  monthKey,
  monthRange,
  weekStart,
} from '../../src/lib/time/weeks';

describe('parseDuration', () => {
  it.each([
    ['2:30', 150],
    ['0:05', 5],
    ['2h30', 150],
    ['2h 30m', 150],
    ['2H30M', 150],
    ['2h', 120],
    ['150m', 150],
    ['45min', 45],
    ['150', 150],
    ['1.5h', 90],
    ['1,5h', 90],
    ['1,5', 90],
    ['0.25', 15],
    [' 1h 5m ', 65],
  ])('%s → %i min', (input, minutes) => {
    expect(parseDuration(input)).toBe(minutes);
  });

  it.each(['', '   ', 'abc', '2:75', '-30', '1h-5', 'h30', '2..5'])('rejects %j', (input) => {
    expect(parseDuration(input)).toBeNull();
  });
});

describe('calendar helpers', () => {
  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30'); // Brussels DST start
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24'); // DST end
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // leap year
  });

  it('lists days inclusively', () => {
    expect(daysBetween('2026-10-30', '2026-11-02')).toEqual([
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
      '2026-11-02',
    ]);
    expect(daysBetween('2026-11-02', '2026-11-01')).toEqual([]);
  });

  it('finds week starts across a year boundary', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28'); // Sunday
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
  });

  it('computes ISO weeks, including week 53 and early-January weeks of the previous year', () => {
    expect(isoWeek('2026-11-03')).toEqual({ year: 2026, week: 45, label: '2026-W45' });
    expect(isoWeek('2026-12-31').label).toBe('2026-W53'); // 2026 has 53 ISO weeks
    expect(isoWeek('2027-01-03').label).toBe('2026-W53'); // still the old ISO year
    expect(isoWeek('2027-01-04').label).toBe('2027-W01');
    expect(isoWeek('2025-12-29').label).toBe('2026-W01'); // Monday belonging to next ISO year
    expect(isoWeek('2026-01-01').label).toBe('2026-W01');
  });

  it('handles months, including February in leap years', () => {
    expect(monthKey('2026-11-03')).toBe('2026-11');
    expect(monthRange('2026-11-17')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(monthRange('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-12-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('formats Brussels clock time', () => {
    expect(formatTime(new Date('2026-11-03T11:04:00Z'))).toBe('12:04'); // UTC+1
    expect(formatTime(new Date('2026-07-01T11:04:00Z'))).toBe('13:04'); // UTC+2
  });
});

const e = (
  userId: string,
  date: string,
  durationMinutes: number,
  extra: Partial<EntryLike> = {},
): EntryLike => ({ userId, date, durationMinutes, ...extra });

const entries: EntryLike[] = [
  e('ian', '2026-10-30', 120, { postId: 'p-dev' }),
  e('luna', '2026-10-30', 60, { category: 'design', postId: 'p-dev' }), // own category wins
  e('ian', '2026-11-01', 30, { taskId: 't-ux' }), // Sunday, same ISO week as 30 Oct
  e('indi', '2026-11-02', 45, { taskId: 't-none' }), // task without category
  e('luna', '2026-12-31', 15), // week 53, other month
];
const posts = [{ id: 'p-dev', category: 'development' as const }];
const tasks = [{ id: 't-ux', category: 'ux' as const }, { id: 't-none' }];

describe('aggregation', () => {
  it('totals and groups', () => {
    expect(totalMinutes(entries)).toBe(270);
    expect(Object.fromEntries(groupByDay(entries))).toEqual({
      '2026-10-30': 180,
      '2026-11-01': 30,
      '2026-11-02': 45,
      '2026-12-31': 15,
    });
    expect(Object.fromEntries(groupByWeek(entries))).toEqual({
      '2026-10-26': 210,
      '2026-11-02': 45,
      '2026-12-28': 15,
    });
    expect(Object.fromEntries(groupByIsoWeek(entries))).toEqual({
      '2026-W44': 210,
      '2026-W45': 45,
      '2026-W53': 15,
    });
    expect(Object.fromEntries(groupByMonth(entries))).toEqual({
      '2026-10': 180,
      '2026-11': 75,
      '2026-12': 15,
    });
    expect(Object.fromEntries(totalsByUser(entries))).toEqual({ ian: 150, luna: 75, indi: 45 });
  });

  it('resolves categories: entry → post → task → uncategorised', () => {
    expect(Object.fromEntries(totalsByCategory(entries, posts, tasks))).toEqual({
      development: 120,
      design: 60,
      ux: 30,
      uncategorised: 60,
    });
    expect(
      entryCategory(
        e('x', '2026-01-01', 1, { postId: 'missing', taskId: 't-ux' }),
        () => undefined,
        () => 'ux',
      ),
    ).toBe('ux');
  });

  it('builds the day × member matrix (also feeds the daily chart)', () => {
    const matrix = dailyMatrix(entries);
    expect(Object.fromEntries(matrix.get('2026-10-30') ?? [])).toEqual({ ian: 120, luna: 60 });
  });

  it('filters by an inclusive date range', () => {
    expect(inRange(entries, '2026-11-01', '2026-11-02')).toHaveLength(2);
    expect(inRange(entries, undefined, '2026-10-30')).toHaveLength(2);
    expect(inRange(entries)).toHaveLength(5);
  });

  it('counts a shared entry fully for every person, like separate entries did', () => {
    const together = { userIds: ['ian', 'luna'], date: '2026-11-03', durationMinutes: 90 };
    const shares = perPerson([together, { ...together, userIds: ['indi'] }]);
    expect(shares.map((s) => s.userId)).toEqual(['ian', 'luna', 'indi']);
    expect(totalMinutes(shares)).toBe(270);
    expect(Object.fromEntries(totalsByUser(shares))).toEqual({ ian: 90, luna: 90, indi: 90 });
    expect(personMinutes(together)).toBe(180);
  });

  it('copes with zero entries', () => {
    expect(totalMinutes([])).toBe(0);
    expect(groupByDay([]).size).toBe(0);
    expect(totalsByCategory([], [], []).size).toBe(0);
    expect(dailyMatrix([]).size).toBe(0);
  });
});

describe('ranges and CSV', async () => {
  const { resolveRange, parseRangeKind } = await import('../../src/lib/time/range');
  const { toCsv } = await import('../../src/lib/time/csv');

  it('resolves week (Mon–Sun), month, all and custom', () => {
    expect(resolveRange('week', '2026-11-04')).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    expect(resolveRange('week', '2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(resolveRange('month', '2026-11-04')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(resolveRange('all', '2026-11-04')).toEqual({ from: '', to: '' });
    expect(resolveRange('custom', '2026-11-04', '2026-10-01', '2026-10-15')).toEqual({
      from: '2026-10-01',
      to: '2026-10-15',
    });
    expect(resolveRange('custom', '2026-11-04')).toEqual({ from: '', to: '' });
  });

  it('parses range kinds from the URL', () => {
    expect(parseRangeKind('week')).toBe('week');
    expect(parseRangeKind('month')).toBe('month');
    expect(parseRangeKind('custom')).toBe('custom');
    expect(parseRangeKind('all')).toBe('all');
    expect(parseRangeKind(null)).toBe('week');
    expect(parseRangeKind('junk')).toBe('week');
  });

  it('writes RFC 4180 CSV', () => {
    expect(
      toCsv([
        ['date', 'minutes', 'description'],
        ['2026-11-04', 90, 'Interviews, round 1'],
        ['2026-11-05', 30, 'He said "wow"\nnext line'],
      ]),
    ).toBe(
      'date,minutes,description\r\n2026-11-04,90,"Interviews, round 1"\r\n2026-11-05,30,"He said ""wow""\nnext line"\r\n',
    );
    expect(toCsv([])).toBe('\r\n');
  });
});
