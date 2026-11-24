import { describe, expect, it } from 'vitest';
import {
  applyGroups,
  findSharedGroups,
  minutesPerPerson,
  type MergeEntry,
} from '../../scripts/lib/shared-entries';

let n = 0;
const e = (userId: string, over: Partial<MergeEntry> = {}): MergeEntry => ({
  id: `e${++n}`,
  userIds: [userId],
  date: '2026-11-10',
  durationMinutes: 60,
  description: 'Coach meeting',
  createdAt: n,
  ...over,
});

describe('findSharedGroups', () => {
  it('merges exact copies for different people into the oldest entry', () => {
    const luna = e('luna', { createdAt: 5 });
    const ian = e('ian', { createdAt: 1, description: '  coach   MEETING ' });
    const { groups, skipped } = findSharedGroups([luna, ian]);
    expect(skipped).toEqual([]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.keep.id).toBe(ian.id);
    expect(groups[0]?.remove.map((r) => r.id)).toEqual([luna.id]);
    expect(groups[0]?.userIds).toEqual(['ian', 'luna']);
  });

  it('never merges different durations, links, days, empty text or the same person twice', () => {
    const { groups, skipped } = findSharedGroups([
      e('ian'),
      e('luna', { durationMinutes: 90 }),
      e('ian', { description: 'Research', taskId: 't1' }),
      e('luna', { description: 'Research', taskId: 't2' }),
      e('ian', { description: 'Pitch', date: '2026-11-11' }),
      e('luna', { description: 'Pitch', date: '2026-11-12' }),
      e('ian', { description: '' }),
      e('luna', { description: '' }),
      e('indi', { description: 'Sketching' }),
      e('indi', { description: 'Sketching' }),
    ]);
    expect(groups).toEqual([]);
    expect(skipped.map((s) => s.reason)).toEqual([
      'different duration, post, task or category',
      'different duration, post, task or category',
      'the same person appears more than once',
    ]);
  });

  it('merges the exact part of a near match and reports the rest', () => {
    const { groups, skipped } = findSharedGroups([
      e('ian'),
      e('luna'),
      e('indi', { durationMinutes: 30 }),
    ]);
    expect(groups[0]?.userIds).toEqual(['ian', 'luna']);
    expect(skipped).toHaveLength(1);
  });

  it('keeps hours per person identical and finds nothing on a second run', () => {
    const all = [e('ian'), e('luna'), e('indi'), e('ian', { description: 'Solo' })];
    const { groups } = findSharedGroups(all);
    const merged = applyGroups(all, groups);
    expect(merged).toHaveLength(2);
    expect(minutesPerPerson(merged)).toEqual(minutesPerPerson(all));
    expect(findSharedGroups(merged).groups).toEqual([]);
  });
});
