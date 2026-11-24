// Shared loader for /blog/new and /blog/[id]/edit.
import type { ComboOption } from '../../components/ui/Combobox';
import type { Post, User } from '../models';
import { personOf } from '../people';
import { toDay } from '../time/dates';
import { listTags } from './repos/tags';
import { listTasks } from './repos/tasks';
import { listEntries } from './repos/timeEntries';
import { getUser, listActiveUsers, listUsers } from './repos/users';

export async function postFormProps(authorId: string, post?: Post) {
  const [users, tags, author, everyone, tasks, entries] = await Promise.all([
    listActiveUsers(),
    listTags(),
    getUser(authorId),
    listUsers(),
    listTasks(),
    post ? listEntries({ postId: post.id }) : Promise.resolve([]),
  ]);
  const fallback: Pick<User, 'fullName' | 'displayName' | 'initials' | 'color'> = {
    fullName: 'Unknown author',
    displayName: 'Unknown',
    initials: '?',
    color: 'stone',
  };
  return {
    author: personOf(author ?? fallback),
    people: users.filter((u) => u.id !== authorId).map((u) => ({ id: u.id, ...personOf(u) })),
    tags: tags.map((t): ComboOption => ({ id: t.id, label: t.name, color: t.color })),
    names: Object.fromEntries(everyone.map((u) => [u.id, u.displayName])),
    linkTasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      ...(t.relatedPostId ? { relatedPostId: t.relatedPostId } : {}),
    })),
    entries: entries.map((e) => ({
      id: e.id,
      userIds: e.userIds,
      date: e.date,
      durationMinutes: e.durationMinutes,
      description: e.description,
      ...(e.postId ? { postId: e.postId } : {}),
      ...(e.taskId ? { taskId: e.taskId } : {}),
      ...(e.category ? { category: e.category } : {}),
    })),
    post: post && {
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      category: post.category ?? ('' as const),
      tagIds: post.tagIds,
      contributorIds: post.contributorIds,
      status: post.status,
      publishedAt: post.publishedAt ? toDay(post.publishedAt) : '',
      aiUsed: post.aiUsed,
      aiNotes: post.aiNotes ?? '',
      coverImage: post.coverImage,
      attachments: post.attachments ?? [],
      updatedAt: post.updatedAt.toISOString(),
    },
  };
}
