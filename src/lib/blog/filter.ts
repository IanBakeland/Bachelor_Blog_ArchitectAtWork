// Blog overview filtering: pure, shared by the island and the unit tests.
import type { Category } from '../../config/categories';
import { weekStart } from '../time/weeks';

export interface OverviewPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category?: Category;
  tagIds: string[];
  authorId: string;
  contributorIds: string[];
  /** 'YYYY-MM-DD' (Brussels). */
  date: string;
  searchText: string;
  minutes: number;
  readingMinutes?: number;
  coverUrl?: string;
  coverAlt?: string;
  /** Number of downloadable documents. */
  files?: number;
}

export type Sort = 'newest' | 'oldest' | 'title';
export type View = 'list' | 'gallery';

export interface Filters {
  q: string;
  categories: Category[];
  tags: string[];
  /** 'and' = post has every selected tag, 'or' = at least one. */
  tagMode: 'and' | 'or';
  /** Author or contributor. */
  people: string[];
  from: string;
  to: string;
  sort: Sort;
  view: View;
}

export const DEFAULT_FILTERS: Filters = {
  q: '',
  categories: [],
  tags: [],
  tagMode: 'or',
  people: [],
  from: '',
  to: '',
  sort: 'newest',
  view: 'gallery', // cards by default; the dense list is the alternative
};

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

export function filterPosts(posts: OverviewPost[], f: Filters): OverviewPost[] {
  const terms = words(f.q);
  const result = posts.filter((p) => {
    if (f.categories.length && !(p.category && f.categories.includes(p.category))) return false;
    if (f.tags.length) {
      const has = (t: string) => p.tagIds.includes(t);
      if (f.tagMode === 'and' ? !f.tags.every(has) : !f.tags.some(has)) return false;
    }
    if (
      f.people.length &&
      !f.people.some((id) => id === p.authorId || p.contributorIds.includes(id))
    )
      return false;
    if (f.from && p.date < f.from) return false;
    if (f.to && p.date > f.to) return false;
    if (terms.length) {
      const haystack = `${p.title} ${p.excerpt} ${p.searchText}`.toLowerCase();
      if (!terms.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });
  const by: Record<Sort, (a: OverviewPost, b: OverviewPost) => number> = {
    newest: (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
    oldest: (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
    title: (a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }),
  };
  return result.sort(by[f.sort]);
}

/** Splits date-sorted posts into runs per week; `week` is that week's Monday. Order is kept. */
export function groupByWeek(posts: OverviewPost[]): { week: string; posts: OverviewPost[] }[] {
  const groups: { week: string; posts: OverviewPost[] }[] = [];
  for (const p of posts) {
    const week = weekStart(p.date);
    const last = groups.at(-1);
    if (last?.week === week) last.posts.push(p);
    else groups.push({ week, posts: [p] });
  }
  return groups;
}

export function activeFilterCount(f: Filters): number {
  return (
    (f.q ? 1 : 0) +
    f.categories.length +
    f.tags.length +
    f.people.length +
    (f.from ? 1 : 0) +
    (f.to ? 1 : 0)
  );
}

// ---------- URL params (shareable links, back button) ----------

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function filtersFromParams(
  params: URLSearchParams,
  validCategories: readonly string[],
): Filters {
  const sort = params.get('sort');
  const view = params.get('view');
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  return {
    q: params.get('q') ?? '',
    categories: list(params.get('cat')).filter((c) => validCategories.includes(c)) as Category[],
    tags: list(params.get('tag')),
    tagMode: params.get('mode') === 'and' ? 'and' : 'or',
    people: list(params.get('by')),
    from: DAY.test(from) ? from : '',
    to: DAY.test(to) ? to : '',
    sort: sort === 'oldest' || sort === 'title' ? sort : 'newest',
    view: view === 'list' ? 'list' : 'gallery',
  };
}

export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.categories.length) p.set('cat', f.categories.join(','));
  if (f.tags.length) p.set('tag', f.tags.join(','));
  if (f.tags.length > 1 && f.tagMode === 'and') p.set('mode', 'and');
  if (f.people.length) p.set('by', f.people.join(','));
  if (f.from) p.set('from', f.from);
  if (f.to) p.set('to', f.to);
  if (f.sort !== 'newest') p.set('sort', f.sort);
  if (f.view !== 'gallery') p.set('view', f.view);
  return p;
}

/** Quick date presets relative to today ('YYYY-MM-DD'). */
export function presetRange(
  preset: '7d' | '30d' | 'month',
  today: string,
): { from: string; to: string } {
  const d = new Date(`${today}T12:00:00Z`);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  const back = new Date(d);
  back.setUTCDate(d.getUTCDate() - (preset === '7d' ? 6 : 29));
  return { from: iso(back), to: today };
}
