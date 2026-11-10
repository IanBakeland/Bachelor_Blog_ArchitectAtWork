import type { Post, Tag, User } from '../models';
import { toDay } from '../time/dates';

const yaml = (value: string) => JSON.stringify(value); // JSON strings are valid YAML double-quoted strings

/** Markdown file for download: YAML front matter + body. */
export function postToMarkdownFile(post: Post, people: User[], tags: Tag[]): string {
  const name = (id: string) => people.find((u) => u.id === id)?.fullName ?? 'Unknown';
  const lines = [
    '---',
    `title: ${yaml(post.title)}`,
    ...(post.publishedAt ? [`date: ${toDay(post.publishedAt)}`] : []),
    ...(post.category ? [`category: ${post.category}`] : []),
    `author: ${yaml(name(post.authorId))}`,
    ...(post.contributorIds.length
      ? [`contributors: [${post.contributorIds.map((id) => yaml(name(id))).join(', ')}]`]
      : []),
    ...(post.tagIds.length
      ? [
          `tags: [${post.tagIds.map((id) => yaml(tags.find((t) => t.id === id)?.name ?? id)).join(', ')}]`,
        ]
      : []),
    `ai_used: ${post.aiUsed}`,
    ...(post.excerpt ? [`excerpt: ${yaml(post.excerpt)}`] : []),
    '---',
    '',
    `# ${post.title}`,
    '',
  ];
  return `${lines.join('\n')}\n${post.contentMarkdown.trim()}\n`;
}
