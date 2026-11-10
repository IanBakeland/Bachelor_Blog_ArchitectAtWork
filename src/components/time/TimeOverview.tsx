import { actions } from 'astro:actions';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type Category } from '../../config/categories';
import { emit, on, type TimeEntryDTO } from '../../lib/client/events';
import {
  dailyMatrix,
  entryCategory,
  inRange,
  totalMinutes,
  totalsByCategory,
  totalsByUser,
} from '../../lib/time/aggregate';
import { toCsv } from '../../lib/time/csv';
import { SITE } from '../../config/site';
import { projectWeek } from '../../lib/stats';
import { formatDay, formatWeekRange } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';
import { resolveRange, type RangeKind } from '../../lib/time/range';
import { addDays, weekStart } from '../../lib/time/weeks';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { Button, IconButton } from '../ui/Button';
import { ConfirmDialog } from '../ui/Dialog';
import { EmptyState } from '../ui/EmptyState';
import { DateInput, Select } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { SegmentedControl } from '../ui/SegmentedControl';
import { toast } from '../ui/Toast';
import { AnimatedDuration } from './AnimatedDuration';
import { BarList } from './BarList';
import { DailyChart } from './DailyChart';
import './time-overview.css';

interface Props {
  entries: TimeEntryDTO[];
  people: (AvatarPerson & { id: string; active: boolean })[];
  posts: { id: string; title: string; slug?: string; category: Category }[];
  tasks: { id: string; title: string; category?: Category }[];
  isEditor: boolean;
  today: string;
  initial: { range: RangeKind; from: string; to: string; member: string; week: string };
}

/** The daily chart shows at most this many days (two months). */
const MAX_CHART_DAYS = 62;

export default function TimeOverview({
  entries: initialEntries,
  people,
  posts,
  tasks,
  isEditor,
  today,
  initial,
}: Props) {
  const [entries, setEntries] = useState(initialEntries);
  const [range, setRange] = useState<RangeKind>(initial.range);
  const [custom, setCustom] = useState({ from: initial.from, to: initial.to });
  // Week view: the Monday of the shown week (?week=YYYY-MM-DD, default this week).
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState(
    /^\d{4}-\d{2}-\d{2}$/.test(initial.week) ? weekStart(initial.week) : thisWeek,
  );
  const weekNumber = projectWeek(week, SITE.projectStart);
  const deadlineWeek = projectWeek(SITE.deadline, SITE.projectStart);
  const [member, setMember] = useState(initial.member);
  const [deleting, setDeleting] = useState<TimeEntryDTO | null>(null);
  const [justSaved, setJustSaved] = useState<string | null>(null);

  // Live updates from the Log time dialog: no reload needed.
  useEffect(() => {
    const offSaved = on('app:time-saved', ({ entry }) => {
      setEntries((list) => [entry, ...list.filter((e) => e.id !== entry.id)]);
      setJustSaved(entry.id); // briefly highlights the row (CSS)
    });
    const offDeleted = on('app:time-deleted', ({ id }) =>
      setEntries((list) => list.filter((e) => e.id !== id)),
    );
    return () => {
      offSaved();
      offDeleted();
    };
  }, []);

  // Shareable URL.
  useEffect(() => {
    const p = new URLSearchParams();
    if (range !== 'week') p.set('range', range);
    if (range === 'week' && week !== thisWeek) p.set('week', week);
    if (range === 'custom' && custom.from) p.set('from', custom.from);
    if (range === 'custom' && custom.to) p.set('to', custom.to);
    if (member) p.set('member', member);
    const qs = p.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  }, [range, custom, member, week, thisWeek]);

  const { from, to } = resolveRange(range, range === 'week' ? week : today, custom.from, custom.to);
  const visible = useMemo(
    () => inRange(entries, from, to).filter((e) => !member || e.userId === member),
    [entries, from, to, member],
  );

  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const postById = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const series = useMemo(
    () =>
      people
        .filter((p) => visible.some((e) => e.userId === p.id))
        .map((p) => ({ id: p.id, name: p.name, color: p.color })),
    [people, visible],
  );

  const total = totalMinutes(visible);
  const byUser = totalsByUser(visible);
  const byCategory = totalsByCategory(visible, posts, tasks);
  const byDay = dailyMatrix(visible);
  const matrix = [...byDay].sort(([a], [b]) => b.localeCompare(a));

  // Chart: every day in the range (or since the first entry), at most the last 62 days.
  // Week and month show all their days, also the ones still to come, so the shape is clear.
  const firstDay = from || visible.reduce((m, e) => (e.date < m ? e.date : m), today);
  const lastDay = to && (range === 'week' || range === 'month' || to < today) ? to : today;
  const dayList: string[] = [];
  for (let d = firstDay; d <= lastDay; d = addDays(d, 1)) dayList.push(d);
  const days = dayList
    .slice(-MAX_CHART_DAYS)
    .map((day) => ({ day, values: byDay.get(day) ?? new Map<string, number>() }));

  // Hover details per chart segment: that person's entries on that day.
  const byDayPerson = new Map<string, TimeEntryDTO[]>();
  for (const e of visible) {
    const key = `${e.date}|${e.userId}`;
    byDayPerson.set(key, [...(byDayPerson.get(key) ?? []), e]);
  }
  const chartDetails = (day: string, userId: string) =>
    (byDayPerson.get(`${day}|${userId}`) ?? []).map((e) => ({
      minutes: e.durationMinutes,
      text:
        e.description ||
        (e.postId && postById.get(e.postId)?.title) ||
        (e.taskId && taskById.get(e.taskId)?.title) ||
        'No description',
    }));

  // Newest day first; within a day in team order, so the same person is always in the same place.
  const order = new Map(people.map((p, i) => [p.id, i]));
  const newestFirst = (a: TimeEntryDTO, b: TimeEntryDTO) =>
    b.date.localeCompare(a.date) || (order.get(a.userId) ?? 99) - (order.get(b.userId) ?? 99);
  const sorted = [...visible].sort(newestFirst);
  // The entry list always shows every entry (only the member filter applies), not just the period.
  const listed = entries.filter((e) => !member || e.userId === member).sort(newestFirst);
  const entryDays: { day: string; entries: TimeEntryDTO[]; minutes: number }[] = [];
  for (const e of listed) {
    const last = entryDays.at(-1);
    if (last?.day === e.date) {
      last.entries.push(e);
      last.minutes += e.durationMinutes;
    } else entryDays.push({ day: e.date, entries: [e], minutes: e.durationMinutes });
  }

  function exportCsv() {
    const rows = sorted.map((e) => [
      e.date,
      personById.get(e.userId)?.name ?? e.userId,
      e.durationMinutes,
      (e.durationMinutes / 60).toFixed(2),
      // Same category resolution as the totals: entry → post → task.
      ((c) => (c === 'uncategorised' ? '' : c))(
        entryCategory(
          e,
          (id) => postById.get(id)?.category,
          (id) => taskById.get(id)?.category,
        ),
      ),
      e.postId ? (postById.get(e.postId)?.title ?? '') : '',
      e.taskId ? (taskById.get(e.taskId)?.title ?? '') : '',
      e.description,
    ]);
    const csv = toCsv([
      ['date', 'member', 'minutes', 'hours', 'category', 'post', 'task', 'description'],
      ...rows,
    ]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `time-entries${from ? `-${from}` : ''}${to ? `-to-${to}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const categoryItems = [
    ...CATEGORIES.map((c) => ({
      key: c.id,
      label: c.label,
      minutes: byCategory.get(c.id) ?? 0,
      color: `var(--chart-${c.id})`,
    })),
    {
      key: 'uncategorised',
      label: 'Uncategorised',
      minutes: byCategory.get('uncategorised') ?? 0,
      color: 'var(--color-text-faint)',
    },
  ].filter((i) => i.minutes > 0);

  return (
    <div className="time">
      <div className="time__filters" role="group" aria-label="Filters">
        <SegmentedControl
          label="Period"
          value={range}
          onChange={(r) => setRange(r as RangeKind)}
          items={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'This month' },
            { value: 'all', label: 'All time' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        {range === 'custom' && (
          <span className="time__dates">
            <DateInput
              aria-label="From"
              value={custom.from}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.currentTarget.value }))}
            />
            <span className="meta">–</span>
            <DateInput
              aria-label="Until"
              value={custom.to}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.currentTarget.value }))}
            />
          </span>
        )}
        <Select
          aria-label="Team member"
          value={member}
          onChange={(e) => setMember(e.currentTarget.value)}
        >
          <option value="">Everyone</option>
          {people
            .filter((p) => p.active || entries.some((e) => e.userId === p.id))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </Select>
        <span className="time__actions">
          {isEditor && (
            <Button variant="primary" onClick={() => emit('app:log-time', {})}>
              <Icon name="clock" /> Log time
            </Button>
          )}
          <Button onClick={exportCsv} disabled={visible.length === 0}>
            Export CSV
          </Button>
        </span>
      </div>

      {range === 'week' && (
        <nav className="week-nav" aria-label="Week">
          <IconButton
            label="Previous week"
            className="week-nav__arrow"
            disabled={weekNumber <= 1}
            onClick={() => setWeek(addDays(week, -7))}
          >
            <Icon name="chevronLeft" />
          </IconButton>
          <div className="week-nav__label" aria-live="polite">
            <p className="week-nav__title">
              Week {weekNumber}
              {weekNumber >= 1 && weekNumber <= deadlineWeek && (
                <span className="week-nav__of"> of {deadlineWeek}</span>
              )}
            </p>
            <p className="week-nav__meta">
              <span>{formatWeekRange(week)}</span>
              {week === thisWeek ? (
                <span className="week-nav__now">Now</span>
              ) : (
                <button type="button" className="week-nav__today" onClick={() => setWeek(thisWeek)}>
                  Back to this week
                </button>
              )}
            </p>
          </div>
          <IconButton
            label="Next week"
            className="week-nav__arrow"
            onClick={() => setWeek(addDays(week, 7))}
          >
            <Icon name="chevronRight" />
          </IconButton>
        </nav>
      )}

      <section className="time__totals" aria-label="Totals">
        <div className="total total--team">
          <span className="eyebrow">Team total</span>
          <span className="total__value" data-total="team">
            <AnimatedDuration minutes={total} />
          </span>
          <span className="meta">
            {visible.length} {visible.length === 1 ? 'entry' : 'entries'}
            {from || to ? ` · ${from ? formatDay(from) : '…'} – ${to ? formatDay(to) : '…'}` : ''}
          </span>
        </div>
        {people
          .filter((p) => byUser.has(p.id) || (p.active && !member))
          .map((p) => {
            const minutes = byUser.get(p.id) ?? 0;
            return (
              <div key={p.id} className="total">
                <span className="total__who">
                  <Avatar person={p} size="sm" decorative />
                  {p.name}
                </span>
                <span className="total__value" data-total={p.id}>
                  <AnimatedDuration minutes={minutes} />
                </span>
                <span className="total__share" aria-hidden="true">
                  <span
                    style={{
                      inlineSize: `${total ? (minutes / total) * 100 : 0}%`,
                      background: `var(--person-${p.color}, var(--color-text-muted))`,
                    }}
                  />
                </span>
              </div>
            );
          })}
      </section>

      {visible.length === 0 ? (
        <EmptyState
          title="No time logged in this period"
          action={
            isEditor ? (
              <Button variant="primary" onClick={() => emit('app:log-time', {})}>
                Log time
              </Button>
            ) : undefined
          }
        >
          Try another period or team member.
        </EmptyState>
      ) : (
        <>
          <section className="time__block" aria-labelledby="weekly-title">
            <h2 id="weekly-title">
              Hours per day
              {dayList.length > MAX_CHART_DAYS && (
                <span className="meta"> · last {MAX_CHART_DAYS} days</span>
              )}
            </h2>
            <DailyChart days={days} series={series} details={chartDetails} />
          </section>

          <section className="time__block" aria-labelledby="category-title">
            <h2 id="category-title">Per category</h2>
            <BarList label="Hours per category" items={categoryItems} />
          </section>

          <section className="time__block" aria-labelledby="daily-title">
            <h2 id="daily-title">Daily activity</h2>
            <div className="table-scroll">
              <table className="daily">
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    {series.map((s) => (
                      <th key={s.id} scope="col" title={s.name}>
                        {s.name.split(' ')[0]}
                      </th>
                    ))}
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {matrix.map(([day, row]) => (
                    <tr key={day}>
                      <th scope="row">{formatDay(day)}</th>
                      {series.map((s) => (
                        <td key={s.id}>
                          {row.get(s.id) ? formatDuration(row.get(s.id) ?? 0) : ''}
                        </td>
                      ))}
                      <td className="daily__sum">
                        {formatDuration([...row.values()].reduce((a, b) => a + b, 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    {series.map((s) => (
                      <td key={s.id}>{formatDuration(byUser.get(s.id) ?? 0)}</td>
                    ))}
                    <td className="daily__sum">{formatDuration(total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      {entryDays.length > 0 && (
        <section className="time__block" aria-labelledby="entries-title">
          <h2 id="entries-title">All entries</h2>
          <ol className="entry-days">
            {entryDays.map((d) => (
              <li key={d.day} className="entry-day">
                <h3 className="entry-day__head">
                  <time dateTime={d.day}>{dayLabel(d.day, today)}</time>
                  <span className="entry-day__total">{formatDuration(d.minutes)}</span>
                </h3>
                <ul className="entry-day__list">
                  {d.entries.map((e) => {
                    const person = personById.get(e.userId);
                    const post = e.postId ? postById.get(e.postId) : undefined;
                    const task = e.taskId ? taskById.get(e.taskId) : undefined;
                    return (
                      <li
                        key={e.id}
                        data-entry={e.id}
                        className={`entry${e.id === justSaved ? ' is-new' : ''}`}
                      >
                        {person && <Avatar person={person} size="sm" decorative />}
                        <div className="entry__body">
                          <p className="entry__who">{person?.name ?? '—'}</p>
                          {e.description && <p className="entry__what">{e.description}</p>}
                          {(post || task) && (
                            <p className="entry__links">
                              {post &&
                                (post.slug ? (
                                  <a href={`/blog/${post.slug}`}>{post.title}</a>
                                ) : (
                                  <span>{post.title}</span>
                                ))}
                              {task && <span>Task: {task.title}</span>}
                            </p>
                          )}
                        </div>
                        <span className="entry__time">{formatDuration(e.durationMinutes)}</span>
                        {isEditor && (
                          <span className="entry__actions">
                            <IconButton
                              label="Edit entry"
                              size="sm"
                              onClick={() => emit('app:log-time', { entry: e })}
                            >
                              <Icon name="pencil" />
                            </IconButton>
                            <IconButton
                              label="Delete entry"
                              size="sm"
                              onClick={() => setDeleting(e)}
                            >
                              <Icon name="trash" />
                            </IconButton>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this time entry?"
        message={
          deleting
            ? `${formatDuration(deleting.durationMinutes)} on ${formatDay(deleting.date)} will be removed from all totals.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          const { error } = await actions.timeEntries.delete({ id: deleting.id });
          if (error) return toast(error.message, 'error');
          emit('app:time-deleted', { id: deleting.id });
          toast('Entry deleted');
          setDeleting(null);
        }}
      />
    </div>
  );
}

const WEEKDAY = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "Today", "Yesterday" or "Monday 9 November" (+ year when not this year). */
function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  const label = WEEKDAY.format(new Date(`${day}T12:00:00Z`));
  return day.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${day.slice(0, 4)}`;
}
