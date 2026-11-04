import { useState } from 'react';
import { isOverdue, type TaskDTO } from '../../lib/planning/tasks';
import { formatDay } from '../../lib/time/dates';
import { addDays, monthRange, weekStart } from '../../lib/time/weeks';
import { StatusBadge } from '../ui/Badges';
import { IconButton } from '../ui/Button';

interface Props {
  tasks: TaskDTO[];
  today: string;
  isEditor: boolean;
  onOpen: (task: TaskDTO) => void;
}

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Month grid by due date + the next 14 days. Deliberately simple. */
export function TaskCalendar({ tasks, today, isEditor, onOpen }: Props) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const { from, to } = monthRange(`${month}-01`);
  const start = weekStart(from);
  const days: string[] = [];
  for (let d = start; d <= to || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  const byDay = new Map<string, TaskDTO[]>();
  for (const t of tasks) if (t.dueDate) byDay.set(t.dueDate, [...(byDay.get(t.dueDate) ?? []), t]);
  const shift = (n: number) => setMonth(monthRange(addDays(n < 0 ? from : to, n)).from.slice(0, 7));
  const upcoming = tasks
    .filter(
      (t) =>
        t.dueDate && t.dueDate >= today && t.dueDate <= addDays(today, 13) && t.status !== 'done',
    )
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  const undated = tasks.filter((t) => !t.dueDate).length;

  const item = (t: TaskDTO) =>
    isEditor ? (
      <button
        type="button"
        className={`cal-task${isOverdue(t, today) ? ' is-overdue' : ''}${t.status === 'done' ? ' is-done' : ''}`}
        onClick={() => onOpen(t)}
      >
        {t.title}
      </button>
    ) : (
      <span
        className={`cal-task${isOverdue(t, today) ? ' is-overdue' : ''}${t.status === 'done' ? ' is-done' : ''}`}
      >
        {t.title}
      </span>
    );

  return (
    <div className="calendar">
      <section aria-labelledby="cal-title">
        <header className="calendar__head">
          <IconButton label="Previous month" onClick={() => shift(-1)}>
            ‹
          </IconButton>
          <h2 id="cal-title">{MONTH.format(new Date(`${month}-01T00:00:00Z`))}</h2>
          <IconButton label="Next month" onClick={() => shift(1)}>
            ›
          </IconButton>
        </header>
        <div className="calendar__grid" role="grid" aria-labelledby="cal-title">
          <div role="row" className="calendar__row">
            {WEEKDAYS.map((d) => (
              <div key={d} className="calendar__weekday" role="columnheader">
                {d}
              </div>
            ))}
          </div>
          {Array.from({ length: Math.ceil(days.length / 7) }, (_, w) =>
            days.slice(w * 7, w * 7 + 7),
          ).map((week) => (
            <div key={week[0]} role="row" className="calendar__row">
              {week.map((d) => (
                <div
                  key={d}
                  role="gridcell"
                  className={`calendar__day${d.slice(0, 7) !== month ? ' is-outside' : ''}${d === today ? ' is-today' : ''}`}
                >
                  <span className="calendar__num" aria-hidden="true">
                    {Number(d.slice(8))}
                  </span>
                  <span className="visually-hidden">{formatDay(d)}</span>
                  {(byDay.get(d) ?? []).map((t) => (
                    <span key={t.id}>{item(t)}</span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
        {undated > 0 && (
          <p className="meta">
            {undated === 1 ? '1 task has no due date' : `${undated} tasks have no due date`} and{' '}
            {undated === 1 ? 'is' : 'are'} not shown.
          </p>
        )}
      </section>
      <section className="upcoming" aria-labelledby="up-title">
        <h2 id="up-title">Next 14 days</h2>
        {upcoming.length === 0 ? (
          <p className="meta">Nothing due in the next two weeks.</p>
        ) : (
          <ul>
            {upcoming.map((t) => (
              <li key={t.id}>
                <span className="meta">{formatDay(t.dueDate ?? '').replace(/ \d{4}$/, '')}</span>
                {item(t)}
                <StatusBadge status={t.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
