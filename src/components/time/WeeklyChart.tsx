import { useState } from 'react';
import { formatDay } from '../../lib/time/dates';
import { formatDuration } from '../../lib/time/duration';
import { addDays } from '../../lib/time/weeks';

export interface Series {
  id: string;
  name: string;
  color: string; // person colour key → var(--person-<key>)
}

interface Props {
  /** Week (Monday) → series id → minutes; weeks in display order. */
  weeks: { start: string; values: Map<string, number> }[];
  series: Series[];
}

const W = 720;
const H = 240;
const PAD = { top: 24, right: 8, bottom: 28, left: 40 };
const GAP = 2; // surface gap between stacked segments

/** Stacked bars per week, one segment per person. Hover = tooltip; table view for screen readers. */
export function WeeklyChart({ weeks, series }: Props) {
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  const totals = weeks.map((w) => [...w.values.values()].reduce((a, b) => a + b, 0));
  const maxHours = Math.max(1, Math.ceil(Math.max(0, ...totals) / 60));
  const step = maxHours <= 5 ? 1 : maxHours <= 20 ? 5 : 10;
  const top = Math.ceil(maxHours / step) * step;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = (W - PAD.left - PAD.right) / Math.max(weeks.length, 1);
  const barW = Math.min(36, slot * 0.6);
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
          aria-label={`Hours per week, stacked per team member, ${weeks.length} weeks. A table version follows.`}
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
          {weeks.map((w, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            let base = PAD.top + plotH;
            const segments = series.filter((s) => (w.values.get(s.id) ?? 0) > 0);
            return (
              <g key={w.start}>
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
                        setHover({
                          x: ((cx + barW / 2) / W) * box.width,
                          y: (segY / H) * box.height,
                          text: `${s.name} · week of ${formatDay(w.start)} · ${formatDuration(minutes)}`,
                        });
                      }}
                    >
                      <title>{`${s.name}, week of ${formatDay(w.start)}: ${formatDuration(minutes)}`}</title>
                    </path>
                  );
                })}
                {(totals[i] ?? 0) > 0 && (
                  <text
                    x={cx}
                    y={PAD.top + plotH - y(totals[i] ?? 0) - 6}
                    className="chart__value"
                    textAnchor="middle"
                  >
                    {formatDuration(totals[i] ?? 0)}
                  </text>
                )}
                {(weeks.length <= 8 || i % Math.ceil(weeks.length / 8) === 0) && (
                  <text x={cx} y={H - 8} className="chart__tick" textAnchor="middle">
                    {formatDay(w.start).replace(/ \d{4}$/, '')}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hover && (
          <div
            className="chart__tooltip"
            style={{ left: hover.x, top: hover.y }}
            role="presentation"
          >
            {hover.text}
          </div>
        )}
      </div>
      <details className="chart__table">
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              {series.map((s) => (
                <th key={s.id} scope="col">
                  {s.name}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w, i) => (
              <tr key={w.start}>
                <th scope="row">
                  {formatDay(w.start)} – {formatDay(addDays(w.start, 6))}
                </th>
                {series.map((s) => (
                  <td key={s.id}>{formatDuration(w.values.get(s.id) ?? 0)}</td>
                ))}
                <td>{formatDuration(totals[i] ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Rect with rounded top corners only (data-end anchored to the baseline). */
function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
