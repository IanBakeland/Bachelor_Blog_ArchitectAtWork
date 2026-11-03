import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE_NAME } from 'astro:env/server';
import { isEditorRoute, safeNext } from './lib/routes';
import { readSession } from './lib/server/session';

// Session cookie → locals.user, then route guards. Actions check the role themselves.
export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();

  const cookie = context.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = cookie ? await readSession(cookie) : null;
  if (cookie && !user) context.cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  context.locals.user = user;

  const { pathname, search } = context.url;

  if (isEditorRoute(pathname) && !user) {
    return context.redirect(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (pathname === '/login' && user) {
    return context.redirect(safeNext(context.url.searchParams.get('next')));
  }

  const response = await next();
  // Pages rendered for a logged-in editor must never be cached by a CDN.
  if (user) response.headers.set('Cache-Control', 'private, no-store');
  return response;
});
