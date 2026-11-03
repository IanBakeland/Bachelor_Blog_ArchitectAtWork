import { useId } from 'react';
import { fromHoursMinutes, MAX_MINUTES, toHoursMinutes } from '../../lib/time/duration';
import './field.css';

interface DurationInputProps {
  /** Total minutes. */
  value: number;
  onChange: (minutes: number) => void;
  label?: string;
  error?: string;
  id?: string;
}

/** Hours + minutes inputs that read and write one total in minutes. */
export function DurationInput({
  value,
  onChange,
  label = 'Duration',
  error,
  id,
}: DurationInputProps) {
  const autoId = useId();
  const base = id ?? autoId;
  const { hours, minutes } = toHoursMinutes(value);
  const errorId = error ? `${base}-error` : undefined;

  const update = (h: number, m: number) => onChange(Math.min(fromHoursMinutes(h, m), MAX_MINUTES));

  return (
    <fieldset className="field" aria-describedby={errorId}>
      <legend className="field__label">{label}</legend>
      <div className="duration">
        <span className="duration__part">
          <input
            id={`${base}-h`}
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={24}
            value={hours}
            aria-label="Hours"
            aria-invalid={error ? true : undefined}
            onChange={(e) => update(e.currentTarget.valueAsNumber, minutes)}
          />
          <span className="duration__unit" aria-hidden="true">
            h
          </span>
        </span>
        <span className="duration__part">
          <input
            id={`${base}-m`}
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            step={5}
            value={minutes}
            aria-label="Minutes"
            aria-invalid={error ? true : undefined}
            onChange={(e) => update(hours, e.currentTarget.valueAsNumber)}
          />
          <span className="duration__unit" aria-hidden="true">
            m
          </span>
        </span>
      </div>
      {error && (
        <span className="field__error" id={errorId}>
          {error}
        </span>
      )}
    </fieldset>
  );
}
