import { z } from 'astro/zod';
import { MAX_FILE_BYTES, MAX_POST_FILES } from '../../config/uploads';
import { categorySchema, daySchema, docIdSchema, postStatusSchema } from './common';

/** Editable post fields. Server-controlled fields (authorId, timestamps, derived text) are never accepted. */
export const postInputSchema = z
  .object({
    title: z.string().trim().min(1, { error: 'Add a title.' }).max(200),
    excerpt: z.string().trim().max(300).default(''),
    content: z.object({ type: z.literal('doc') }).loose(),
    coverImage: z.object({ url: z.url(), path: z.string(), alt: z.string().max(300) }).optional(),
    /** Downloadable PDFs, uploaded to our own Blob store under files/ (never an arbitrary link). */
    attachments: z
      .array(
        z.object({
          url: z
            .url()
            .regex(/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/files\/[^/]+$/, {
              error: 'Attachments must be uploaded here.',
            }),
          path: z.string().max(200),
          name: z.string().trim().min(1).max(200),
          size: z.number().int().positive().max(MAX_FILE_BYTES),
        }),
      )
      .max(MAX_POST_FILES)
      .default([]),
    /** Optional: a coach meeting or admin post fits none of the three. */
    category: categorySchema.optional(),
    tagIds: z.array(docIdSchema).max(30).default([]),
    contributorIds: z.array(docIdSchema).max(10).default([]),
    status: postStatusSchema,
    /** Calendar day 'YYYY-MM-DD'; stored as a Timestamp at noon UTC. */
    publishedAt: daySchema.optional(),
    aiUsed: z.boolean().default(false),
    aiNotes: z.string().trim().max(2000).optional(),
  })
  .refine((p) => p.status !== 'published' || p.publishedAt, {
    error: 'Choose a publication date.',
    path: ['publishedAt'],
  });
export type PostInput = z.infer<typeof postInputSchema>;
