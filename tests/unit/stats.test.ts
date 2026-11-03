import { describe, expect, it } from 'vitest';
import { progressStats, weekStart, weeklyActivity } from '../../src/lib/stats';

describe('progressStats', () => {
  it('counts only published posts and sums all minutes', () => {
    expect(
      progressStats({
        entries: [{ durationMinutes: 90 }, { durationMinutes: 45 }, { durationMinutes: 5 }],
        posts: [{ status: 'published' }, { status: 'draft' }, { status: 'published' }],
        tasks: [
          { status: 'done' },
          { status: 'in_progress' },
          { status: 'in_progress' },
          { status: 'not_started' },
        ],
      }),
    ).toEqual({ totalMinutes: 140, publishedPosts: 2, tasksDone: 1, tasksInProgress: 2 });
  });

  it('is all zeros for an empty database', () => {
    expect(progressStats({ entries: [], posts: [], tasks: [] })).toEqual({
      totalMinutes: 0,
      publishedPosts: 0,
      tasksDone: 0,
      tasksInProgress: 0,
    });
  });
});

describe('weeks', () => {
  it('finds the Monday of a week', () => {
    expect(weekStart('2026-11-03')).toBe('2026-11-02'); // Tuesday → Monday
    expect(weekStart('2026-11-02')).toBe('2026-11-02');
    expect(weekStart('2026-11-08')).toBe('2026-11-02'); // Sunday belongs to the same week
    expect(weekStart('2027-01-01')).toBe('2026-12-28'); // across the year boundary
  });

  it('lists every week from the first activity to now, with totals', () => {
    const weeks = weeklyActivity({
      entryDays: [
        { day: '2026-10-28', minutes: 120 },
        { day: '2026-10-30', minutes: 30 },
        { day: '2026-11-03', minutes: 60 },
      ],
      postDays: ['2026-10-28', '2026-10-29'],
      today: '2026-11-17',
    });
    expect(weeks.map((w) => [w.start, w.number, w.minutes, w.posts, w.current])).toEqual([
      ['2026-10-26', 1, 150, 2, false],
      ['2026-11-02', 2, 60, 0, false],
      ['2026-11-09', 3, 0, 0, false], // empty weeks stay visible
      ['2026-11-16', 4, 0, 0, true],
    ]);
  });

  it('without data shows only the current week; future dates are ignored', () => {
    expect(weeklyActivity({ entryDays: [], postDays: [], today: '2026-11-03' })).toEqual([
      { start: '2026-11-02', number: 1, minutes: 0, posts: 0, current: true },
    ]);
    expect(
      weeklyActivity({
        entryDays: [{ day: '2027-01-01', minutes: 60 }],
        postDays: [],
        today: '2026-11-03',
      }),
    ).toHaveLength(1);
  });
});
