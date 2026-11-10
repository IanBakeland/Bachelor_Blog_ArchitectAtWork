import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { FieldValue } from 'firebase-admin/firestore';
import type { Task } from '../lib/models';
import type { TaskDTO } from '../lib/planning/tasks';
import { db } from '../lib/server/firebase-admin';
import { getPost } from '../lib/server/repos/posts';
import { createTask, deleteTask, getTask, listTasks, updateTask } from '../lib/server/repos/tasks';
import { listUsers } from '../lib/server/repos/users';
import { weekStart } from '../lib/time/weeks';
import { docIdSchema, taskStatusSchema } from '../lib/validation/common';
import { taskInputSchema, type TaskInput } from '../lib/validation/task';
import { requireEditor } from './guard';

export const toTaskDTO = (
  t: Omit<Task, 'createdBy' | 'createdAt' | 'updatedAt' | 'source' | 'notionExtra'>,
): TaskDTO => ({
  id: t.id,
  title: t.title,
  description: t.description,
  status: t.status,
  assigneeIds: t.assigneeIds,
  tagIds: t.tagIds,
  order: t.order,
  ...(t.category ? { category: t.category } : {}),
  ...(t.dueDate ? { dueDate: t.dueDate } : {}),
  ...(t.startDate ? { startDate: t.startDate } : {}),
  ...(t.relatedPostId ? { relatedPostId: t.relatedPostId } : {}),
  ...(t.estimatedMinutes ? { estimatedMinutes: t.estimatedMinutes } : {}),
  ...(t.week ? { week: t.week } : {}),
});

async function check(input: TaskInput) {
  const [people, post] = await Promise.all([
    listUsers(),
    input.relatedPostId ? getPost(input.relatedPostId) : null,
  ]);
  const unknown = input.assigneeIds.filter((id) => !people.some((p) => p.id === id));
  if (unknown.length)
    throw new ActionError({ code: 'BAD_REQUEST', message: 'An assignee does not exist.' });
  if (input.relatedPostId && !post)
    throw new ActionError({ code: 'BAD_REQUEST', message: 'The related post no longer exists.' });
  return {
    title: input.title,
    description: input.description,
    status: input.status,
    assigneeIds: [...new Set(input.assigneeIds)],
    tagIds: [...new Set(input.tagIds)],
    category: input.category,
    dueDate: input.dueDate,
    startDate: input.startDate,
    relatedPostId: input.relatedPostId,
    estimatedMinutes: input.estimatedMinutes,
    week: input.week ? weekStart(input.week) : undefined,
  };
}

/** New cards go to the bottom of their column. */
async function nextOrder(status: TaskDTO['status']): Promise<number> {
  const all = await listTasks();
  return Math.max(0, ...all.filter((t) => t.status === status).map((t) => t.order)) + 1;
}

export const tasks = {
  create: defineAction({
    input: taskInputSchema,
    handler: async (input, context) => {
      const user = requireEditor(context);
      const data = await check(input);
      const order = await nextOrder(data.status);
      const id = await createTask({ ...data, order, createdBy: user.uid });
      return toTaskDTO({ id, ...data, order });
    },
  }),

  update: defineAction({
    input: z.object({ id: docIdSchema, task: taskInputSchema }),
    handler: async ({ id, task }, context) => {
      requireEditor(context);
      const existing = await getTask(id);
      if (!existing)
        throw new ActionError({ code: 'NOT_FOUND', message: 'This task no longer exists.' });
      const data = await check(task);
      const order = data.status === existing.status ? existing.order : await nextOrder(data.status);
      await updateTask(id, { ...data, order });
      return toTaskDTO({ id, ...data, order });
    },
  }),

  /** Link a task to a post, or unlink it (postId null). Used by the post editor's Tasks panel. */
  link: defineAction({
    input: z.object({ id: docIdSchema, postId: docIdSchema.nullable() }),
    handler: async ({ id, postId }, context) => {
      requireEditor(context);
      const task = await getTask(id);
      if (!task)
        throw new ActionError({ code: 'NOT_FOUND', message: 'This task no longer exists.' });
      if (postId && !(await getPost(postId)))
        throw new ActionError({ code: 'BAD_REQUEST', message: 'The post no longer exists.' });
      await updateTask(id, { relatedPostId: postId ?? undefined });
      return toTaskDTO({ ...task, relatedPostId: postId ?? undefined });
    },
  }),

  /** Drag and drop: only status and position change. */
  move: defineAction({
    input: z.object({ id: docIdSchema, status: taskStatusSchema, order: z.number().finite() }),
    handler: async ({ id, status, order }, context) => {
      requireEditor(context);
      if (!(await getTask(id)))
        throw new ActionError({ code: 'NOT_FOUND', message: 'This task no longer exists.' });
      await updateTask(id, { status, order });
      return { id, status, order };
    },
  }),

  /** Deletes the task. Logged time is never deleted: linked entries are kept and unlinked. */
  delete: defineAction({
    input: z.object({ id: docIdSchema }),
    handler: async ({ id }, context) => {
      requireEditor(context);
      const linked = await db.collection('timeEntries').where('taskId', '==', id).get();
      const batch = db.batch();
      linked.docs.forEach((d) =>
        batch.update(d.ref, {
          taskId: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        }),
      );
      await batch.commit();
      await deleteTask(id);
      return { id, unlinkedEntries: linked.size };
    },
  }),
};
