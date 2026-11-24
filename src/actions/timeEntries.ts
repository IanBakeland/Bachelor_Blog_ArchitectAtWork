import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import type { TimeEntryDTO } from '../lib/client/events';
import type { TimeEntry } from '../lib/models';
import { db } from '../lib/server/firebase-admin';
import { getPost } from '../lib/server/repos/posts';
import { getTask, listTasks } from '../lib/server/repos/tasks';
import { createEntry, deleteEntry, getEntry, updateEntry } from '../lib/server/repos/timeEntries';
import { getUser, listActiveUsers } from '../lib/server/repos/users';
import { today } from '../lib/time/dates';
import { docIdSchema } from '../lib/validation/common';
import { timeEntryInputSchema, type TimeEntryInput } from '../lib/validation/timeEntry';
import { requireEditor } from './guard';

/** Thrown as message so the dialog can ask "save anyway?". */
export const FUTURE_DATE = 'FUTURE_DATE';

const dto = (
  e: Pick<
    TimeEntry,
    'userIds' | 'date' | 'durationMinutes' | 'description' | 'postId' | 'taskId' | 'category'
  >,
  id: string,
): TimeEntryDTO => ({
  id,
  userIds: e.userIds,
  date: e.date,
  durationMinutes: e.durationMinutes,
  description: e.description,
  ...(e.postId ? { postId: e.postId } : {}),
  ...(e.taskId ? { taskId: e.taskId } : {}),
  ...(e.category ? { category: e.category } : {}),
});

/** References must exist; a future date needs explicit confirmation. */
async function check(input: TimeEntryInput, allowFuture: boolean) {
  if (input.date > today() && !allowFuture)
    throw new ActionError({ code: 'BAD_REQUEST', message: FUTURE_DATE });
  const [people, post, task] = await Promise.all([
    Promise.all(input.userIds.map(getUser)),
    input.postId ? getPost(input.postId) : null,
    input.taskId ? getTask(input.taskId) : null,
  ]);
  if (people.some((p) => !p))
    throw new ActionError({ code: 'BAD_REQUEST', message: 'That team member does not exist.' });
  if (input.postId && !post)
    throw new ActionError({ code: 'BAD_REQUEST', message: 'The linked post no longer exists.' });
  if (input.taskId && !task)
    throw new ActionError({ code: 'BAD_REQUEST', message: 'The linked task no longer exists.' });
  return {
    userIds: input.userIds,
    date: input.date,
    durationMinutes: input.durationMinutes,
    description: input.description,
    postId: input.postId,
    taskId: input.taskId,
    // Defaults from the linked post, then task, so "hours per category" stays meaningful.
    category: input.category ?? post?.category ?? task?.category,
  };
}

export const timeEntries = {
  /** Data for the dialog's pickers, loaded when it opens (keeps every page light). */
  options: defineAction({
    handler: async (_input, context) => {
      requireEditor(context);
      const [people, postsSnap, tasks] = await Promise.all([
        listActiveUsers(),
        db.collection('posts').select('title', 'category', 'status').get(),
        listTasks(),
      ]);
      return {
        people: people.map((u) => ({
          id: u.id,
          name: u.fullName,
          initials: u.initials,
          color: u.color,
        })),
        posts: postsSnap.docs
          .map((d) => ({
            id: d.id,
            title: String(d.get('title') || 'Untitled'),
            category: d.get('category'),
            draft: d.get('status') !== 'published',
          }))
          .sort((a, b) => a.title.localeCompare(b.title)),
        tasks: tasks
          .map((t) => ({ id: t.id, title: t.title, category: t.category }))
          .sort((a, b) => a.title.localeCompare(b.title)),
      };
    },
  }),

  /** One entry, also when several people worked together; each of them gets the full time. */
  create: defineAction({
    input: timeEntryInputSchema.extend({ allowFuture: z.boolean().default(false) }),
    handler: async ({ allowFuture, ...input }, context) => {
      const user = requireEditor(context);
      const data = await check(input, allowFuture);
      return dto(data, await createEntry({ ...data, createdBy: user.uid }));
    },
  }),

  update: defineAction({
    input: z.object({
      id: docIdSchema,
      entry: timeEntryInputSchema,
      allowFuture: z.boolean().default(false),
    }),
    handler: async ({ id, entry, allowFuture }, context) => {
      requireEditor(context);
      if (!(await getEntry(id)))
        throw new ActionError({ code: 'NOT_FOUND', message: 'This entry no longer exists.' });
      const data = await check(entry, allowFuture);
      await updateEntry(id, data);
      return dto(data, id);
    },
  }),

  delete: defineAction({
    input: z.object({ id: docIdSchema }),
    handler: async ({ id }, context) => {
      requireEditor(context);
      await deleteEntry(id);
      return { id };
    },
  }),
};
