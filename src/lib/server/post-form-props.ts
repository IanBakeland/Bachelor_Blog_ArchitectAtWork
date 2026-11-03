// Shared loader for /blog/new and /blog/[id]/edit.
import type { ComboOption } from '../../components/ui/Combobox';
import type { Post, User } from '../models';
import { personOf } from '../people';
import { toDay } from '../time/dates';
import { listTags } from './repos/tags';
import { getUser, listActiveUsers } from './repos/users';

export async function postFormProps(authorId: string, post?: Post) {
  const [users, tags, author] = await Promise.all([
    listActiveUsers(),
    listTags(),
    getUser(authorId),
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
    post: post && {
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      category: post.category,
      tagIds: post.tagIds,
      contributorIds: post.contributorIds,
      status: post.status,
      publishedAt: post.publishedAt ? toDay(post.publishedAt) : '',
      aiUsed: post.aiUsed,
      aiNotes: post.aiNotes ?? '',
      coverImage: post.coverImage,
      updatedAt: post.updatedAt.toISOString(),
    },
  };
}
