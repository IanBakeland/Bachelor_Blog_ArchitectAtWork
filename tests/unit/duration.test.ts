import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  fromHoursMinutes,
  isValidDuration,
  toHoursMinutes,
} from '../../src/lib/time/duration';

describe('duration helpers', () => {
  it('splits minutes into hours and minutes', () => {
    expect(toHoursMinutes(135)).toEqual({ hours: 2, minutes: 15 });
    expect(toHoursMinutes(0)).toEqual({ hours: 0, minutes: 0 });
    expect(toHoursMinutes(-5)).toEqual({ hours: 0, minutes: 0 });
  });

  it('combines hours and minutes, ignoring junk', () => {
    expect(fromHoursMinutes(2, 15)).toBe(135);
    expect(fromHoursMinutes(0, 90)).toBe(90);
    expect(fromHoursMinutes(Number.NaN, 30)).toBe(30);
    expect(fromHoursMinutes(-1, 10)).toBe(10);
  });

  it('formats compactly', () => {
    expect(formatDuration(135)).toBe('2h 15m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(180)).toBe('3h');
    expect(formatDuration(0)).toBe('0m');
  });

  it('validates the stored range 1..1440', () => {
    expect(isValidDuration(1)).toBe(true);
    expect(isValidDuration(1440)).toBe(true);
    expect(isValidDuration(0)).toBe(false);
    expect(isValidDuration(1441)).toBe(false);
    expect(isValidDuration(1.5)).toBe(false);
  });
});
