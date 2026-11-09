import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  filterPosts,
  groupByWeek,
  filtersFromParams,
  filtersToParams,
  presetRange,
  type Filters,
  type OverviewPost,
} from '../../src/lib/blog/filter';

const post = (over: Partial<OverviewPost>): OverviewPost => ({
  id: over.slug ?? 'x',
  slug: 'x',
  title: 'Untitled',
  excerpt: '',
  category: 'ux',
  tagIds: [],
  authorId: 'ian',
  contributorIds: [],
  date: '2026-10-28',
  searchText: '',
  minutes: 0,
  ...over,
});

const posts = [
  post({
    slug: 'stakeholders',
    title: 'Who is involved?',
    category: 'ux',
    tagIds: ['pitch', 'research'],
    authorId: 'luna',
    date: '2026-10-28',
    searchText: 'stakeholder map rings',
  }),
  post({
    slug: 'journey',
    title: "Archibald's morning",
    category: 'ux',
    tagIds: ['research'],
    authorId: 'luna',
    contributorIds: ['indi'],
    date: '2026-10-29',
    searchText: 'proto persona journey',
  }),
  post({
    slug: 'prototype',
    title: 'Something between concepting and prototyping',
    category: 'development',
    tagIds: ['pitch'],
    authorId: 'ian',
    date: '2026-10-30',
    searchText: 'hand tracking pinch',
  }),
  post({
    slug: 'moodboard',
    title: 'Moodboard',
    category: 'design',
    tagIds: [],
    authorId: 'indi',
    date: '2026-11-02',
    excerpt: 'Black box minimalism',
  }),
];

const run = (f: Partial<Filters>) =>
  filterPosts(posts, { ...DEFAULT_FILTERS, ...f }).map((p) => p.slug);

describe('filterPosts', () => {
  it('no filters: everything, newest first', () => {
    expect(run({})).toEqual(['moodboard', 'prototype', 'journey', 'stakeholders']);
  });

  it('categories combine with OR', () => {
    expect(run({ categories: ['ux'] })).toEqual(['journey', 'stakeholders']);
    expect(run({ categories: ['ux', 'design'] })).toEqual(['moodboard', 'journey', 'stakeholders']);
  });

  it('tags: OR by default, AND when asked', () => {
    expect(run({ tags: ['pitch', 'research'] })).toEqual(['prototype', 'journey', 'stakeholders']);
    expect(run({ tags: ['pitch', 'research'], tagMode: 'and' })).toEqual(['stakeholders']);
  });

  it('people match author or contributor', () => {
    expect(run({ people: ['indi'] })).toEqual(['moodboard', 'journey']);
  });

  it('date range is inclusive', () => {
    expect(run({ from: '2026-10-29', to: '2026-10-30' })).toEqual(['prototype', 'journey']);
    expect(run({ from: '2026-11-01' })).toEqual(['moodboard']);
  });

  it('search covers title, excerpt and body text; all words must match', () => {
    expect(run({ q: 'pinch' })).toEqual(['prototype']);
    expect(run({ q: 'MINIMALISM' })).toEqual(['moodboard']);
    expect(run({ q: 'involved' })).toEqual(['stakeholders']);
    expect(run({ q: 'stakeholder pinch' })).toEqual([]);
  });

  it('all filters combine with AND', () => {
    expect(run({ categories: ['ux'], tags: ['research'], people: ['luna'], q: 'persona' })).toEqual(
      ['journey'],
    );
    expect(run({ categories: ['design'], tags: ['pitch'] })).toEqual([]);
  });

  it('sorts oldest first or by title', () => {
    expect(run({ sort: 'oldest' })[0]).toBe('stakeholders');
    expect(run({ sort: 'title' })).toEqual(['journey', 'moodboard', 'prototype', 'stakeholders']);
  });
});

describe('URL params', () => {
  it('round-trips every filter', () => {
    const f: Filters = {
      q: 'pinch',
      categories: ['ux', 'design'],
      tags: ['a', 'b'],
      tagMode: 'and',
      people: ['ian'],
      from: '2026-10-01',
      to: '2026-10-31',
      sort: 'title',
      view: 'list', // the non-default view must survive the URL
    };
    expect(filtersFromParams(filtersToParams(f), ['ux', 'design', 'development'])).toEqual(f);
  });

  it('keeps defaults out of the URL and ignores junk', () => {
    expect(filtersToParams(DEFAULT_FILTERS).toString()).toBe('');
    const parsed = filtersFromParams(
      new URLSearchParams('cat=ux,hacking&from=yesterday&sort=random&view=grid'),
      ['ux'],
    );
    expect(parsed).toEqual({ ...DEFAULT_FILTERS, categories: ['ux'] });
  });

  it('counts active filters', () => {
    expect(
      activeFilterCount({
        ...DEFAULT_FILTERS,
        q: 'x',
        categories: ['ux'],
        tags: ['a', 'b'],
        from: '2026-01-01',
      }),
    ).toBe(5);
  });
});

describe('presetRange', () => {
  it('computes last 7 / 30 days and this month, inclusive of today', () => {
    expect(presetRange('7d', '2026-11-03')).toEqual({ from: '2026-10-28', to: '2026-11-03' });
    expect(presetRange('30d', '2026-11-03')).toEqual({ from: '2026-10-05', to: '2026-11-03' });
    expect(presetRange('month', '2026-11-03')).toEqual({ from: '2026-11-01', to: '2026-11-03' });
  });
});

describe('groupByWeek', () => {
  it('groups date-sorted posts by their Monday, keeping order', () => {
    const posts = ['2026-11-09', '2026-11-08', '2026-11-02', '2026-10-20'].map((date) =>
      post({ slug: date, date }),
    );
    const groups = groupByWeek(posts);
    expect(groups.map((g) => [g.week, g.posts.map((p) => p.date)])).toEqual([
      ['2026-11-09', ['2026-11-09']],
      ['2026-11-02', ['2026-11-08', '2026-11-02']],
      ['2026-10-19', ['2026-10-20']],
    ]);
  });
});
