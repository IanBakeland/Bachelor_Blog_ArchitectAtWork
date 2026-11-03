// Types shared by server and client code.
export type Role = 'editor';

/** The logged-in user as known to the server (Astro.locals.user). */
export interface SessionUser {
  uid: string;
  role: Role;
  displayName: string;
  initials: string;
  color: string;
  photoUrl?: string;
}
