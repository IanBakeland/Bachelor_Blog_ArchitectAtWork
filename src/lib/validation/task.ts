import { z } from 'astro/zod';
import { categorySchema, daySchema, docIdSchema, taskStatusSchema } from './common';

export const taskInputSchema = z
  .object({
    title: z.string().trim().min(1, { error: 'Add a task title.' }).max(200),
    description: z.string().max(5000).default(''),
    status: taskStatusSchema.default('not_started'),
    assigneeIds: z.array(docIdSchema).max(10).default([]),
    category: categorySchema.optional(),
    tagIds: z.array(docIdSchema).max(30).default([]),
    dueDate: daySchema.optional(),
    startDate: daySchema.optional(),
    week: daySchema.optional(),
    relatedPostId: docIdSchema.optional(),
    estimatedMinutes: z.number().int().positive().optional(),
  })
  .refine((t) => !t.startDate || !t.dueDate || t.startDate <= t.dueDate, {
    error: 'The start date must be before the due date.',
    path: ['dueDate'],
  });
export type TaskInput = z.infer<typeof taskInputSchema>;
