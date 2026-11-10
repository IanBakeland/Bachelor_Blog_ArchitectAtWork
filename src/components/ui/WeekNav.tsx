import { SITE } from '../../config/site';
import { projectWeek } from '../../lib/stats';
import { formatWeekRange } from '../../lib/time/dates';
import { addDays } from '../../lib/time/weeks';
import { IconButton } from './Button';
import { Icon } from './Icon';
import './week-nav.css';

interface Props {
  /** Monday of the shown week. */
  week: string;
  /** Monday of the current week. */
  thisWeek: string;
  onChange: (week: string) => void;
}

/** ‹ Week 3 of 8 › — project-timeline weeks (SITE.projectStart), with a way back to this week. */
export function WeekNav({ week, thisWeek, onChange }: Props) {
  const n = projectWeek(week, SITE.projectStart);
  const last = projectWeek(SITE.deadline, SITE.projectStart);
  return (
    <nav className="week-nav" aria-label="Week">
      <IconButton
        label="Previous week"
        className="week-nav__arrow"
        disabled={n <= 1}
        onClick={() => onChange(addDays(week, -7))}
      >
        <Icon name="chevronLeft" />
      </IconButton>
      <div className="week-nav__label" aria-live="polite">
        <p className="week-nav__title">
          Week {n}
          {n >= 1 && n <= last && <span className="week-nav__of"> of {last}</span>}
        </p>
        <p className="week-nav__meta">
          <span>{formatWeekRange(week)}</span>
          {week === thisWeek ? (
            <span className="week-nav__now">Now</span>
          ) : (
            <button type="button" className="week-nav__today" onClick={() => onChange(thisWeek)}>
              Back to this week
            </button>
          )}
        </p>
      </div>
      <IconButton
        label="Next week"
        className="week-nav__arrow"
        onClick={() => onChange(addDays(week, 7))}
      >
        <Icon name="chevronRight" />
      </IconButton>
    </nav>
  );
}
