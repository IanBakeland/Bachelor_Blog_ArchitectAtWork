import type { Category } from '../../config/categories';
import type { TagColor } from '../../config/site';
import { formatDay } from '../../lib/time/dates';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { CategoryBadge, TagChip } from '../ui/Badges';
import { Icon } from '../ui/Icon';
import './post-card.css';

export interface PostCardData {
  slug: string;
  title: string;
  excerpt: string;
  category?: Category;
  date: string;
  readingMinutes?: number;
  coverUrl?: string;
  coverAlt?: string;
  /** Number of downloadable documents. */
  files?: number;
  author?: AvatarPerson;
  tags: { id: string; name: string; color: TagColor }[];
}

/** Cover card used by the homepage and the blog gallery. Static (no JS) unless inside an island. */
export function PostCard({
  post,
  headingLevel = 3,
  featured = false,
}: {
  post: PostCardData;
  headingLevel?: 2 | 3;
  /** The newest post: wide card, cover beside the text. */
  featured?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={featured ? 'post-card post-card--featured' : 'post-card'}>
      <a href={`/blog/${post.slug}`} className="post-card__link">
        {/* The frame clips the hover zoom and keeps huge images from sizing the card. */}
        <span className="post-card__media" data-category={post.category}>
          {post.coverUrl ? (
            <img
              className="post-card__cover"
              src={post.coverUrl}
              alt={post.coverAlt ?? ''}
              loading="lazy"
            />
          ) : (
            <span className="post-card__cover post-card__cover--empty" aria-hidden="true">
              <span className="post-card__initial">{post.title.trim().charAt(0)}</span>
            </span>
          )}
        </span>
        <span className="post-card__body">
          <span className="post-card__kicker">
            <CategoryBadge category={post.category} />
            <span className="eyebrow">
              <time dateTime={post.date}>{formatDay(post.date)}</time>
              {post.readingMinutes ? ` · ${post.readingMinutes} min read` : ''}
            </span>
            {post.files ? (
              <span className="post-card__files" title="Includes a downloadable document">
                <Icon name="paperclip" />
                {post.files === 1 ? 'PDF' : `${post.files} PDFs`}
              </span>
            ) : null}
          </span>
          <Heading className="post-card__title">{post.title}</Heading>
          {post.excerpt && <span className="post-card__excerpt">{post.excerpt}</span>}
        </span>
      </a>
      <span className="post-card__foot">
        <span className="post-card__meta">
          {post.author && <Avatar person={post.author} size="sm" decorative />}
          <span className="meta">{post.author?.name ?? '—'}</span>
        </span>
        {post.tags.length > 0 && (
          <span className="post-card__tags">
            {post.tags.map((t) => (
              <TagChip key={t.id} name={t.name} color={t.color} />
            ))}
          </span>
        )}
      </span>
    </article>
  );
}
