// Route rules shared by middleware, login and tests. Pure functions only.

/** Editor-only pages (AGENTS.md §5/§6). Everything else is public read. */
const EDITOR_ROUTES = [
  /^\/blog\/new\/?$/,
  /^\/blog\/drafts\/?$/,
  /^\/blog\/[^/]+\/edit\/?$/,
  /^\/profile\/?$/,
  /^\/dev(\/|$)/,
];

export function isEditorRoute(pathname: string): boolean {
  return EDITOR_ROUTES.some((re) => re.test(pathname));
}

/**
 * Only allow same-site relative redirects after login, so ?next= can't send
 * people to another site ("open redirect").
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  if (next.startsWith('/login')) return '/';
  return next;
}
