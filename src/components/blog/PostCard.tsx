import type { Category } from '../../config/categories';
import type { TagColor } from '../../config/site';
import { formatDay } from '../../lib/time/dates';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { CategoryBadge, TagChip } from '../ui/Badges';
import './post-card.css';

export interface PostCardData {
  slug: string;
  title: string;
  excerpt: string;
  category: Category;
  date: string;
  coverUrl?: string;
  coverAlt?: string;
  author?: AvatarPerson;
  tags: { id: string; name: string; color: TagColor }[];
}

/** Cover card used by the homepage and the blog gallery. Static (no JS) unless inside an island. */
export function PostCard({ post, headingLevel = 3 }: { post: PostCardData; headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className="post-card">
      <a href={`/blog/${post.slug}`} className="post-card__link">
        {post.coverUrl ? (
          <img
            className="post-card__cover"
            src={post.coverUrl}
            alt={post.coverAlt ?? ''}
            loading="lazy"
          />
        ) : (
          <span className="post-card__cover post-card__cover--empty" aria-hidden="true" />
        )}
        <span className="post-card__body">
          <CategoryBadge category={post.category} />
          <Heading className="post-card__title">{post.title}</Heading>
          {post.excerpt && <span className="post-card__excerpt">{post.excerpt}</span>}
        </span>
      </a>
      <span className="post-card__meta">
        {post.author && <Avatar person={post.author} size="sm" decorative />}
        <span className="meta">
          {post.author?.name ?? '—'} · <time dateTime={post.date}>{formatDay(post.date)}</time>
        </span>
      </span>
      {post.tags.length > 0 && (
        <span className="post-card__tags">
          {post.tags.map((t) => (
            <TagChip key={t.id} name={t.name} color={t.color} />
          ))}
        </span>
      )}
    </article>
  );
}
