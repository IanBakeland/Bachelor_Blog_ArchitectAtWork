import { ActionError, defineAction } from 'astro:actions';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/server/firebase-admin';
import { z } from 'astro/zod';
import { toMarkdown } from '../lib/content/markdown';
import { toSearchText } from '../lib/content/search-text';
import { isValidDoc } from '../lib/content/validate';
import { createPost, deletePost, getPost, slugExists, updatePost } from '../lib/server/repos/posts';
import { notifyPostPublished } from '../lib/server/notify';
import { uniqueSlug } from '../lib/slug';
import { dayToDate } from '../lib/time/dates';
import type { PostInput } from '../lib/validation/post';
import { postInputSchema } from '../lib/validation/post';
import { docIdSchema } from '../lib/validation/common';
import { requireEditor } from './guard';

/** Server-derived fields: never trusted from the client. */
function derive(input: PostInput, authorId: string) {
  if (!isValidDoc(input.content)) {
    throw new ActionError({
      code: 'BAD_REQUEST',
      message: 'The post content is not valid. Reload and try again.',
    });
  }
  return {
    title: input.title,
    excerpt: input.excerpt,
    content: input.content,
    contentMarkdown: toMarkdown(input.content),
    searchText: toSearchText(input.content, input.title, input.excerpt),
    coverImage: input.coverImage,
    attachments: input.attachments,
    category: input.category,
    tagIds: [...new Set(input.tagIds)],
    contributorIds: [...new Set(input.contributorIds)].filter((id) => id !== authorId),
    status: input.status,
    publishedAt: input.publishedAt ? dayToDate(input.publishedAt) : undefined,
    aiUsed: input.aiUsed,
    aiNotes: input.aiNotes || undefined,
  };
}

export const posts = {
  create: defineAction({
    input: postInputSchema,
    handler: async (input, context) => {
      const user = requireEditor(context);
      const slug = await uniqueSlug(input.title, (s) => slugExists(s));
      const id = await createPost({
        ...derive(input, user.uid),
        slug,
        authorId: user.uid,
        updatedBy: user.uid,
      });
      if (input.status === 'published')
        await notifyPostPublished({ ...input, slug, authorId: user.uid }, context.url.origin);
      return { id, slug };
    },
  }),

  update: defineAction({
    input: z.object({ id: docIdSchema, post: postInputSchema }),
    handler: async ({ id, post }, context) => {
      const user = requireEditor(context);
      const existing = await getPost(id);
      if (!existing)
        throw new ActionError({ code: 'NOT_FOUND', message: 'This post no longer exists.' });
      // The slug follows the title only while the post is a draft; published links stay stable.
      const retitledDraft = existing.status === 'draft' && post.title !== existing.title;
      const slug = retitledDraft
        ? await uniqueSlug(post.title, (s) => slugExists(s, id))
        : existing.slug;
      await updatePost(id, { ...derive(post, existing.authorId), slug, updatedBy: user.uid });
      if (existing.status !== 'published' && post.status === 'published')
        await notifyPostPublished(
          { ...post, slug, authorId: existing.authorId },
          context.url.origin,
        );
      return { id, slug };
    },
  }),

  /** Deletes the post. Logged time and tasks are never deleted: they are kept and unlinked. */
  delete: defineAction({
    input: z.object({ id: docIdSchema }),
    handler: async ({ id }, context) => {
      requireEditor(context);
      const [entries, tasks] = await Promise.all([
        db.collection('timeEntries').where('postId', '==', id).get(),
        db.collection('tasks').where('relatedPostId', '==', id).get(),
      ]);
      const batch = db.batch();
      const touched = { updatedAt: FieldValue.serverTimestamp() };
      entries.docs.forEach((d) => batch.update(d.ref, { postId: FieldValue.delete(), ...touched }));
      tasks.docs.forEach((d) =>
        batch.update(d.ref, { relatedPostId: FieldValue.delete(), ...touched }),
      );
      await batch.commit();
      await deletePost(id);
      return { id, unlinkedEntries: entries.size, unlinkedTasks: tasks.size };
    },
  }),
};
