import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, categoryLabel, type Category } from '../../config/categories';
import type { TagColor } from '../../config/site';
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  filterPosts,
  filtersToParams,
  groupByWeek,
  presetRange,
  type Filters,
  type OverviewPost,
  type Sort,
} from '../../lib/blog/filter';
import { formatDay, formatWeekRange } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';
import { projectWeek } from '../../lib/stats';
import { addDays, weekStart } from '../../lib/time/weeks';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { CategoryBadge } from '../ui/Badges';
import { Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { EmptyState } from '../ui/EmptyState';
import { DateInput, Input, Select } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { PostCard } from './PostCard';
import { EASE, gsap, reducedMotion } from '../../lib/client/motion';
import './blog-explorer.css';

interface Props {
  posts: OverviewPost[];
  tags: { id: string; name: string; color: TagColor }[];
  people: (AvatarPerson & { id: string })[];
  initial: Filters;
  isEditor: boolean;
  today: string;
  /** SITE.projectStart: its week is project week 1 (same as the homepage timeline). */
  projectStart: string;
}

export default function BlogExplorer({
  posts,
  tags,
  people,
  initial,
  isEditor,
  today,
  projectStart,
}: Props) {
  const [f, setF] = useState<Filters>(initial);
  const [query, setQuery] = useState(initial.q);
  const update = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));

  // Debounce typing into the search box.
  useEffect(() => {
    const t = window.setTimeout(() => update({ q: query.trim() }), 200);
    return () => window.clearTimeout(t);
  }, [query]);

  // Keep the URL in sync (shareable links, back button).
  useEffect(() => {
    const params = filtersToParams(f).toString();
    const url = `${window.location.pathname}${params ? `?${params}` : ''}`;
    if (url !== `${window.location.pathname}${window.location.search}`)
      window.history.replaceState(null, '', url);
  }, [f]);

  const results = useMemo(() => filterPosts(posts, f), [posts, f]);
  // Date sorts are shown per week; title sort is one flat list.
  const groups = useMemo(
    () => (f.sort === 'title' ? [{ week: '', posts: results }] : groupByWeek(results)),
    [results, f.sort],
  );
  const thisWeek = weekStart(today);
  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  const activeCount = activeFilterCount(f);
  const filtersRef = useRef<HTMLDetailsElement>(null);

  // First load only: the server-rendered posts (kept hidden by [data-enter-list], see base.css)
  // fade up in a short stagger. Filtering later just swaps the results, no replay.
  const listRef = useRef<HTMLDivElement>(null);
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const items = listRef.current ? [...listRef.current.children].slice(0, 12) : [];
    const tween =
      items.length > 0 && !reducedMotion()
        ? gsap.fromTo(
            items,
            { opacity: 0, y: 16 },
            { opacity: 1, y: 0, duration: 0.5, ease: EASE, stagger: 0.05 },
          )
        : null;
    setEntering(false);
    return () => {
      tween?.revert();
    };
  }, []);
  const enterProps = { ref: listRef, 'data-enter-list': entering ? '' : undefined };

  // On small screens start with the filter panel closed (unless filters are active).
  useEffect(() => {
    if (
      filtersRef.current &&
      window.matchMedia('(max-width: 56rem)').matches &&
      activeFilterCount(initial) === 0
    ) {
      filtersRef.current.open = false;
    }
  }, [initial]);

  const chips: { key: string; label: string; remove: () => void }[] = [
    ...(f.q
      ? [{ key: 'q', label: `“${f.q}”`, remove: () => (setQuery(''), update({ q: '' })) }]
      : []),
    ...f.categories.map((c) => ({
      key: `c-${c}`,
      label: categoryLabel(c),
      remove: () => update({ categories: f.categories.filter((x) => x !== c) }),
    })),
    ...f.tags.map((t) => ({
      key: `t-${t}`,
      label: `#${tagById.get(t)?.name ?? t}`,
      remove: () => update({ tags: f.tags.filter((x) => x !== t) }),
    })),
    ...f.people.map((p) => ({
      key: `p-${p}`,
      label: personById.get(p)?.name ?? p,
      remove: () => update({ people: f.people.filter((x) => x !== p) }),
    })),
    ...(f.from
      ? [{ key: 'from', label: `From ${formatDay(f.from)}`, remove: () => update({ from: '' }) }]
      : []),
    ...(f.to
      ? [{ key: 'to', label: `Until ${formatDay(f.to)}`, remove: () => update({ to: '' }) }]
      : []),
  ];

  const clearAll = () => {
    setQuery('');
    setF({ ...DEFAULT_FILTERS, sort: f.sort, view: f.view });
  };

  return (
    <div className="explorer">
      <div className="explorer__top">
        <label className="explorer__search">
          <Icon name="search" />
          <span className="visually-hidden">Search posts</span>
          <Input
            type="search"
            value={query}
            placeholder="Search titles and content…"
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <Select
          aria-label="Sort"
          value={f.sort}
          onChange={(e) => update({ sort: e.currentTarget.value as Sort })}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
        </Select>
        <SegmentedControl
          label="View"
          value={f.view}
          onChange={(v) => update({ view: v === 'list' ? 'list' : 'gallery' })}
          items={[
            { value: 'gallery', label: 'Gallery' },
            { value: 'list', label: 'List' },
          ]}
        />
      </div>

      <details ref={filtersRef} className="explorer__filters" open>
        <summary>
          Filters{activeCount > 0 && <span className="explorer__badge">{activeCount}</span>}
        </summary>
        <div className="explorer__grid">
          <fieldset className="explorer__group">
            <legend className="field__label">Category</legend>
            <div className="explorer__toggles">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cat-toggle cat-toggle--${c.id}`}
                  aria-pressed={f.categories.includes(c.id)}
                  onClick={() => update({ categories: toggle(f.categories, c.id as Category) })}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="explorer__group">
            <Combobox
              label="Tags"
              options={tags.map((t) => ({ id: t.id, label: t.name, color: t.color }))}
              value={f.tags}
              onChange={(ids) => update({ tags: ids })}
              placeholder="Any tag"
            />
            {f.tags.length > 1 && (
              <SegmentedControl
                label="Tag matching"
                value={f.tagMode}
                onChange={(m) => update({ tagMode: m === 'and' ? 'and' : 'or' })}
                items={[
                  { value: 'or', label: 'Any tag' },
                  { value: 'and', label: 'All tags' },
                ]}
              />
            )}
          </div>

          <fieldset className="explorer__group">
            <legend className="field__label">Author or contributor</legend>
            <div className="explorer__toggles">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="person-toggle"
                  aria-pressed={f.people.includes(p.id)}
                  onClick={() => update({ people: toggle(f.people, p.id) })}
                >
                  <Avatar person={p} size="sm" decorative />
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="explorer__group">
            <legend className="field__label">Date</legend>
            <div className="explorer__dates">
              <DateInput
                aria-label="From"
                value={f.from}
                max={f.to || undefined}
                onChange={(e) => update({ from: e.currentTarget.value })}
              />
              <span className="meta">–</span>
              <DateInput
                aria-label="Until"
                value={f.to}
                min={f.from || undefined}
                onChange={(e) => update({ to: e.currentTarget.value })}
              />
            </div>
            <div className="explorer__toggles">
              <button
                type="button"
                className="preset"
                onClick={() => update(presetRange('7d', today))}
              >
                Last 7 days
              </button>
              <button
                type="button"
                className="preset"
                onClick={() => update(presetRange('30d', today))}
              >
                Last 30 days
              </button>
              <button
                type="button"
                className="preset"
                onClick={() => update(presetRange('month', today))}
              >
                This month
              </button>
            </div>
          </fieldset>
        </div>
      </details>

      <div className="explorer__status">
        <p className="explorer__count" role="status" aria-live="polite">
          <strong>{results.length}</strong> {results.length === 1 ? 'post' : 'posts'}
          {activeCount > 0 && <span className="meta"> of {posts.length}</span>}
        </p>
        {chips.length > 0 && (
          <ul className="explorer__chips" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.key}>
                <span className="filter-chip">
                  {c.label}
                  <button type="button" aria-label={`Remove filter ${c.label}`} onClick={c.remove}>
                    <Icon name="x" />
                  </button>
                </span>
              </li>
            ))}
            <li>
              <button type="button" className="explorer__clear" onClick={clearAll}>
                Clear all
              </button>
            </li>
          </ul>
        )}
      </div>

      {posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          action={
            isEditor ? (
              <Button variant="primary" href="/blog/new">
                <Icon name="plus" /> Write the first post
              </Button>
            ) : undefined
          }
        >
          The team hasn't published anything yet. Check back soon.
        </EmptyState>
      ) : results.length === 0 ? (
        <EmptyState
          title="No posts match"
          action={<Button onClick={clearAll}>Clear filters</Button>}
        >
          Try fewer filters or another search term.
        </EmptyState>
      ) : (
        <div className="post-weeks" {...enterProps}>
          {groups.map((g, gi) => (
            <section
              key={g.week || 'all'}
              className="post-week"
              aria-label={g.week ? `Week ${projectWeek(g.week, projectStart)}` : undefined}
            >
              {g.week && (
                <header className="post-week__head">
                  <h2 className="post-week__title">{`Week ${projectWeek(g.week, projectStart)}`}</h2>
                  <span className="meta">
                    {g.week === thisWeek
                      ? 'This week · '
                      : g.week === addDays(thisWeek, -7)
                        ? 'Last week · '
                        : ''}
                    {formatWeekRange(g.week)} · {g.posts.length}{' '}
                    {g.posts.length === 1 ? 'post' : 'posts'}
                  </span>
                </header>
              )}
              {f.view === 'list' ? (
                <ol className="post-list">
                  {g.posts.map((p) => {
                    const author = personById.get(p.authorId);
                    return (
                      <li key={p.id} className="post-row">
                        <a href={`/blog/${p.slug}`} className="post-row__title">
                          {p.title}
                          {p.files ? (
                            <span
                              className="post-row__files"
                              title="Includes a downloadable document"
                            >
                              <Icon name="paperclip" />
                              <span className="visually-hidden">(has download)</span>
                            </span>
                          ) : null}
                        </a>
                        <CategoryBadge category={p.category} />
                        <span className="post-row__author">{author?.name ?? '—'}</span>
                        <time className="meta" dateTime={p.date}>
                          {formatDay(p.date)}
                        </time>
                        <span className="meta post-row__time">
                          {p.minutes > 0 ? formatDuration(p.minutes) : '—'}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <ul className="post-grid">
                  {g.posts.map((p, i) => {
                    const author = personById.get(p.authorId);
                    // The newest post is shown larger, but only in the default newest-first order.
                    const featured =
                      gi === 0 && i === 0 && f.sort === 'newest' && results.length > 1;
                    return (
                      <li key={p.id} className={featured ? 'post-grid__featured' : undefined}>
                        <PostCard
                          featured={featured}
                          headingLevel={g.week ? 3 : 2}
                          post={{
                            ...p,
                            author,
                            tags: p.tagIds
                              .map((t) => tagById.get(t))
                              .filter((t) => t !== undefined),
                          }}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
