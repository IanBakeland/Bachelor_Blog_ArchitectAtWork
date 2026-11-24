import { z } from 'astro/zod';
import { categorySchema, daySchema, docIdSchema, minutesSchema } from './common';

/** Matches firestore.rules, which checks each person exists (rules allow only a few lookups). */
export const MAX_PEOPLE_PER_ENTRY = 5;

export const timeEntryInputSchema = z.object({
  userIds: z
    .array(docIdSchema)
    .min(1, 'Pick at least one team member.')
    .max(MAX_PEOPLE_PER_ENTRY)
    .transform((ids) => [...new Set(ids)]),
  date: daySchema,
  durationMinutes: minutesSchema,
  description: z.string().trim().max(2000).default(''),
  postId: docIdSchema.optional(),
  taskId: docIdSchema.optional(),
  category: categorySchema.optional(),
});
export type TimeEntryInput = z.infer<typeof timeEntryInputSchema>;
