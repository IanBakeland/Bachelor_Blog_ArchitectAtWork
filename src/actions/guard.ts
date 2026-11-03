import { ActionError, type ActionAPIContext } from 'astro:actions';
import type { SessionUser } from '../lib/types';

/** Every mutating action starts with this. Actions are public endpoints (/_actions/…). */
export function requireEditor(context: ActionAPIContext): SessionUser {
  const user = context.locals.user;
  if (!user || user.role !== 'editor') {
    throw new ActionError({ code: 'UNAUTHORIZED', message: 'Log in as a team member to do this.' });
  }
  return user;
}
