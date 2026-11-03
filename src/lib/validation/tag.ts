import { z } from 'astro/zod';
import { slugify } from '../slug';
import { tagColorSchema } from './common';

export const tagCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Give the tag a name.' })
    .max(40, { error: 'Keep tag names under 40 characters.' })
    .refine((name) => slugify(name).length > 0, { error: 'Use at least one letter or number.' }),
  color: tagColorSchema.optional(),
});
export type TagCreateInput = z.infer<typeof tagCreateSchema>;
