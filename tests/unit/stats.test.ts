import { describe, expect, it } from 'vitest';
import { progressStats, projectWeek, weekStart, weeklyActivity } from '../../src/lib/stats';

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
    const post = (day: string, title: string) => ({
      day,
      title,
      slug: title,
      category: 'ux' as const,
    });
    const weeks = weeklyActivity({
      entryDays: [
        { day: '2026-10-28', minutes: 120 },
        { day: '2026-10-30', minutes: 30 },
        { day: '2026-11-03', minutes: 60 },
      ],
      posts: [post('2026-10-28', 'a'), post('2026-10-29', 'b')],
      taskDues: [],
      today: '2026-11-17',
    });
    expect(
      weeks.map((w) => [w.start, w.number, w.minutes, w.posts.length, w.current, w.future]),
    ).toEqual([
      ['2026-10-26', 1, 150, 2, false, false],
      ['2026-11-02', 2, 60, 0, false, false],
      ['2026-11-09', 3, 0, 0, false, false], // empty weeks stay visible
      ['2026-11-16', 4, 0, 0, true, false],
    ]);
    expect(weeks[0]?.posts.map((p) => p.title)).toEqual(['a', 'b']);
  });

  it('task due dates count per status and extend the range into the future', () => {
    const weeks = weeklyActivity({
      entryDays: [],
      posts: [],
      taskDues: [
        { day: '2026-10-28', status: 'done' },
        { day: '2026-10-29', status: 'not_started' },
        { day: '2026-11-18', status: 'in_progress' },
      ],
      today: '2026-11-03',
    });
    expect(weeks.map((w) => [w.start, w.current, w.future])).toEqual([
      ['2026-10-26', false, false],
      ['2026-11-02', true, false],
      ['2026-11-09', false, true],
      ['2026-11-16', false, true],
    ]);
    expect(weeks[0]?.tasks).toEqual({ not_started: 1, in_progress: 0, done: 1 });
    expect(weeks[3]?.tasks).toEqual({ not_started: 0, in_progress: 1, done: 0 });
  });

  it('without data shows only the current week; future time and posts are ignored', () => {
    expect(weeklyActivity({ entryDays: [], posts: [], taskDues: [], today: '2026-11-03' })).toEqual(
      [
        {
          start: '2026-11-02',
          number: 1,
          minutes: 0,
          posts: [],
          tasks: { not_started: 0, in_progress: 0, done: 0 },
          current: true,
          future: false,
        },
      ],
    );
    expect(
      weeklyActivity({
        entryDays: [{ day: '2027-01-01', minutes: 60 }],
        posts: [],
        taskDues: [],
        today: '2026-11-03',
      }),
    ).toHaveLength(1);
  });

  it('until extends the range to the deadline week with empty upcoming weeks', () => {
    const weeks = weeklyActivity({
      entryDays: [],
      posts: [],
      taskDues: [],
      today: '2026-11-03',
      until: '2026-11-18',
    });
    expect(weeks.map((w) => [w.start, w.future])).toEqual([
      ['2026-11-02', false],
      ['2026-11-09', true],
      ['2026-11-16', true],
    ]);
  });
});

describe('projectWeek', () => {
  it('counts weeks from the week containing the fixed start date', () => {
    expect(projectWeek('2026-10-26', '2026-10-28')).toBe(1);
    expect(projectWeek('2026-11-01', '2026-10-28')).toBe(1);
    expect(projectWeek('2026-11-09', '2026-10-28')).toBe(3);
    expect(projectWeek('2026-10-25', '2026-10-28')).toBe(0);
  });

  it('weeklyActivity numbers from start and starts the range there', () => {
    const weeks = weeklyActivity({
      entryDays: [{ day: '2026-11-04', minutes: 30 }],
      posts: [],
      taskDues: [],
      today: '2026-11-09',
      start: '2026-10-28',
    });
    expect(weeks.map((w) => [w.start, w.number])).toEqual([
      ['2026-10-26', 1],
      ['2026-11-02', 2],
      ['2026-11-09', 3],
    ]);
  });
});
