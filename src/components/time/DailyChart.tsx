import { useState } from 'react';
import { formatDay } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';

export interface Series {
  id: string;
  name: string;
  color: string; // person colour key → var(--person-<key>)
}

interface Props {
  /** Day ('YYYY-MM-DD') → series id → minutes; days in display order, empty days included. */
  days: { day: string; values: Map<string, number> }[];
  series: Series[];
  /** The entries behind one bar segment, shown in the hover tooltip. */
  details?: (day: string, seriesId: string) => { minutes: number; text: string }[];
}

const W = 720;
const H = 240;
const PAD = { top: 24, right: 8, bottom: 28, left: 40 };
const GAP = 2; // surface gap between stacked segments

const isMonday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() === 1;
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

/** Stacked bars per day, one segment per person. Hover = tooltip; table view for screen readers. */
export function DailyChart({ days, series, details }: Props) {
  const [hover, setHover] = useState<{
    x: number;
    y: number;
    flip: boolean; // right half of the chart: open the tooltip to the left
    title: string;
    lines: { minutes: number; text: string }[];
  } | null>(null);
  const totals = days.map((w) => [...w.values.values()].reduce((a, b) => a + b, 0));
  const maxHours = Math.max(1, Math.ceil(Math.max(0, ...totals) / 60));
  const step = maxHours <= 5 ? 1 : maxHours <= 20 ? 5 : 10;
  const top = Math.ceil(maxHours / step) * step;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = (W - PAD.left - PAD.right) / Math.max(days.length, 1);
  const barW = Math.min(28, Math.max(2, slot * 0.7));
  // Few days: label every bar and its total. Many days: label Mondays only, totals on hover.
  const y = (minutes: number) => (minutes / 60 / top) * plotH;

  return (
    <figure className="chart">
      <div className="chart__legend" aria-hidden="true">
        {series.map((s) => (
          <span key={s.id} className="chart__key">
            <span
              className="chart__swatch"
              style={{ background: `var(--person-${s.color}, var(--color-text-muted))` }}
            />
            {s.name}
          </span>
        ))}
      </div>
      <div className="chart__plot" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Hours per day, stacked per team member, ${days.length} days. A table version follows.`}
        >
          {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((h) => {
            const gy = PAD.top + plotH - (h / top) * plotH;
            return (
              <g key={h}>
                <line x1={PAD.left} x2={W - PAD.right} y1={gy} y2={gy} className="chart__grid" />
                <text x={PAD.left - 8} y={gy + 4} className="chart__tick" textAnchor="end">
                  {h}h
                </text>
              </g>
            );
          })}
          {days.map((w, i) => {
            const few = days.length <= 16;
            const cx = PAD.left + slot * i + slot / 2;
            let base = PAD.top + plotH;
            const segments = series.filter((s) => (w.values.get(s.id) ?? 0) > 0);
            return (
              <g key={w.day}>
                {segments.map((s, j) => {
                  const minutes = w.values.get(s.id) ?? 0;
                  const h = Math.max(y(minutes) - (j > 0 ? GAP : 0), 1);
                  base -= h + (j > 0 ? GAP : 0);
                  const isTop = j === segments.length - 1;
                  const segY = base;
                  return (
                    <path
                      key={s.id}
                      d={roundedTop(cx - barW / 2, segY, barW, h, isTop ? 4 : 0)}
                      fill={`var(--person-${s.color}, var(--color-text-muted))`}
                      onMouseMove={(e) => {
                        const box = (
                          e.currentTarget.ownerSVGElement as SVGSVGElement
                        ).getBoundingClientRect();
                        const flip = cx > W * 0.6;
                        setHover({
                          x: ((flip ? cx - barW / 2 : cx + barW / 2) / W) * box.width,
                          y: (segY / H) * box.height,
                          flip,
                          title: `${s.name} · ${formatDay(w.day).replace(/ \d{4}$/, '')} · ${formatDuration(minutes)}`,
                          lines: details?.(w.day, s.id) ?? [],
                        });
                      }}
                    >
                      <title>{`${s.name}, ${formatDay(w.day)}: ${formatDuration(minutes)}`}</title>
                    </path>
                  );
                })}
                {few && (totals[i] ?? 0) > 0 && (
                  <text
                    x={cx}
                    y={PAD.top + plotH - y(totals[i] ?? 0) - 6}
                    className="chart__value"
                    textAnchor="middle"
                  >
                    {formatDuration(totals[i] ?? 0)}
                  </text>
                )}
                {(few || isMonday(w.day)) && (
                  <text
                    x={cx}
                    y={H - 8}
                    className={`chart__tick${days.length <= 10 ? ' chart__tick--day' : ''}`}
                    textAnchor="middle"
                  >
                    {days.length <= 10 && (
                      <tspan className="chart__weekday">
                        {WEEKDAY.format(new Date(`${w.day}T12:00:00Z`))}{' '}
                      </tspan>
                    )}
                    <tspan className="chart__date">{formatDay(w.day).replace(/ \d{4}$/, '')}</tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hover && (
          <div
            className={`chart__tooltip${hover.flip ? ' chart__tooltip--left' : ''}`}
            style={{ left: hover.x, top: hover.y }}
            role="presentation"
          >
            <strong>{hover.title}</strong>
            {hover.lines.length > 0 && (
              <ul>
                {hover.lines.map((l, i) => (
                  <li key={i}>
                    <span className="chart__tooltip-time">{formatDuration(l.minutes)}</span>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <details className="chart__table">
        <summary>Show as table</summary>
        <div className="table-scroll">
          <table>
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
              {days.map((w, i) =>
                (totals[i] ?? 0) === 0 ? null : (
                  <tr key={w.day}>
                    <th scope="row">{formatDay(w.day)}</th>
                    {series.map((s) => (
                      <td key={s.id}>{formatDuration(w.values.get(s.id) ?? 0)}</td>
                    ))}
                    <td>{formatDuration(totals[i] ?? 0)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Rect with rounded top corners only (data-end anchored to the baseline). */
function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
