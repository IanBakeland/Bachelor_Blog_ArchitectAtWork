// Session cookies: Firebase ID token → httpOnly session cookie → SessionUser.
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { SessionUser } from '../types';
import { adminAuth, db } from './firebase-admin';

/** Firebase allows 5 minutes to 2 weeks. */
export const SESSION_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;
const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

export class SessionError extends Error {
  constructor(
    message: string,
    readonly status: 401 | 403,
  ) {
    super(message);
  }
}

/** Exchanges a fresh ID token for a session cookie. Only editors get one. */
export async function createSessionCookie(idToken: string): Promise<string> {
  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch {
    throw new SessionError('Invalid or expired sign-in.', 401);
  }
  if (Date.now() - decoded.auth_time * 1000 > RECENT_SIGN_IN_MS) {
    throw new SessionError('Sign-in is too old. Please log in again.', 401);
  }
  if (decoded.role !== 'editor') {
    throw new SessionError('This account has no access to the platform.', 403);
  }
  return adminAuth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
}

/** Verifies the cookie (incl. revocation) and loads the profile. Null when invalid. */
export async function readSession(cookie: string): Promise<SessionUser | null> {
  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifySessionCookie(cookie, true);
  } catch {
    return null;
  }
  if (decoded.role !== 'editor') return null;

  const profile = (await db.doc(`users/${decoded.uid}`).get()).data();
  const displayName = String(profile?.displayName ?? decoded.name ?? decoded.email ?? 'Editor');
  return {
    uid: decoded.uid,
    role: 'editor',
    displayName,
    initials: String(profile?.initials ?? displayName.slice(0, 2).toUpperCase()),
    color: String(profile?.color ?? 'ian'),
    ...(profile?.photoUrl ? { photoUrl: String(profile.photoUrl) } : {}),
  };
}

/** Logout: revoke refresh tokens so the session can't be reused anywhere. */
export async function revokeSession(cookie: string): Promise<void> {
  try {
    const decoded = await adminAuth.verifySessionCookie(cookie, false);
    await adminAuth.revokeRefreshTokens(decoded.sub);
  } catch {
    // Already invalid: nothing to revoke.
  }
}
