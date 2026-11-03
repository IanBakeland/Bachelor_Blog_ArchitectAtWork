import type { APIRoute } from 'astro';
import { SESSION_COOKIE_NAME } from 'astro:env/server';
import {
  createSessionCookie,
  revokeSession,
  SESSION_MAX_AGE_SECONDS,
  SessionError,
} from '../../../lib/server/session';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Log in: { idToken } → httpOnly session cookie. */
export const POST: APIRoute = async ({ request, cookies }) => {
  // JSON-only: a cross-site form can't send this content type without a CORS preflight.
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return json({ error: 'Expected JSON' }, 415);
  }
  const body: unknown = await request.json().catch(() => null);
  const idToken = typeof body === 'object' && body && 'idToken' in body ? body.idToken : null;
  if (typeof idToken !== 'string' || idToken.length === 0)
    return json({ error: 'Missing idToken' }, 400);

  try {
    const sessionCookie = await createSessionCookie(idToken);
    cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: import.meta.env.PROD,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return json({ ok: true });
  } catch (error) {
    if (error instanceof SessionError) return json({ error: error.message }, error.status);
    throw error;
  }
};

/** Log out: revoke tokens and clear the cookie. */
export const DELETE: APIRoute = async ({ cookies }) => {
  const cookie = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookie) await revokeSession(cookie);
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  return new Response(null, { status: 204 });
};
