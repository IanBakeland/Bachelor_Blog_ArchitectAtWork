import type { APIRoute } from 'astro';
import { SITE } from '../config/site';
import { buildRss } from '../lib/content/rss';
import { listPublishedMeta } from '../lib/server/repos/posts';
import { listUsers } from '../lib/server/repos/users';

/** Public RSS feed: published posts only, newest first. */
export const GET: APIRoute = async ({ url }) => {
  const [posts, people] = await Promise.all([listPublishedMeta(50), listUsers()]);
  const nameOf = new Map(people.map((u) => [u.id, u.displayName]));
  const xml = buildRss(
    { title: SITE.name, description: SITE.description, origin: url.origin },
    posts.map((p) => ({ ...p, author: nameOf.get(p.authorId) })),
  );
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
