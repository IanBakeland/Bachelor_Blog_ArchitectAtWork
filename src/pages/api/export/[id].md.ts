import type { APIRoute } from 'astro';
import { postToMarkdownFile } from '../../../lib/content/export';
import { getPost } from '../../../lib/server/repos/posts';
import { listTags } from '../../../lib/server/repos/tags';
import { listUsers } from '../../../lib/server/repos/users';

/** Markdown download. Published posts are public; drafts only for editors. */
export const GET: APIRoute = async ({ params, locals }) => {
  const post = params.id ? await getPost(params.id) : null;
  if (!post || (post.status !== 'published' && !locals.user)) {
    return new Response('Not found', { status: 404 });
  }
  const [people, tags] = await Promise.all([listUsers(), listTags()]);
  return new Response(postToMarkdownFile(post, people, tags), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${post.slug}.md"`,
      'Cache-Control':
        post.status === 'published' && !locals.user ? 'public, max-age=60' : 'private, no-store',
    },
  });
};
