import { z } from 'astro/zod';
import { CATEGORIES } from '../../config/categories';
import { TASK_STATUSES } from '../../config/statuses';
import { TAG_COLORS } from '../../config/site';

const ids = <T extends { id: string }>(list: readonly T[]) =>
  list.map((x) => x.id) as [T['id'], ...T['id'][]];

export const categorySchema = z.enum(ids(CATEGORIES));
export const taskStatusSchema = z.enum(ids(TASK_STATUSES));
export const tagColorSchema = z.enum(TAG_COLORS);
export const postStatusSchema = z.enum(['draft', 'published']);

/** Calendar day in Europe/Brussels, stored as 'YYYY-MM-DD'. */
export const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Use a date like 2026-11-03.' });
export const docIdSchema = z.string().min(1).max(128);
export const minutesSchema = z
  .number()
  .int({ error: 'Use whole minutes.' })
  .min(1, { error: 'Log at least 1 minute.' })
  .max(24 * 60, { error: 'A day has at most 24 hours.' });
