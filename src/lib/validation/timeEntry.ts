import { z } from 'astro/zod';
import { categorySchema, daySchema, docIdSchema, minutesSchema } from './common';

export const timeEntryInputSchema = z.object({
  userId: docIdSchema,
  date: daySchema,
  durationMinutes: minutesSchema,
  description: z.string().trim().max(2000).default(''),
  postId: docIdSchema.optional(),
  taskId: docIdSchema.optional(),
  category: categorySchema.optional(),
});
export type TimeEntryInput = z.infer<typeof timeEntryInputSchema>;
