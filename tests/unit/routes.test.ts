import { describe, expect, it } from 'vitest';
import { isEditorRoute, safeNext } from '../../src/lib/routes';

describe('isEditorRoute', () => {
  it.each(['/blog/new', '/blog/drafts', '/blog/abc123/edit', '/profile', '/dev/ui', '/dev'])(
    '%s is editor-only',
    (p) => {
      expect(isEditorRoute(p)).toBe(true);
    },
  );
  it.each([
    '/',
    '/blog',
    '/blog/my-post',
    '/planning',
    '/time-tracking',
    '/login',
    '/developer-notes',
  ])('%s is public', (p) => {
    expect(isEditorRoute(p)).toBe(false);
  });
});

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/blog/new')).toBe('/blog/new');
    expect(safeNext('/planning?view=list')).toBe('/planning?view=list');
  });
  it.each([
    null,
    undefined,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    '/login?next=/x',
  ])('falls back to / for %s', (v) => {
    expect(safeNext(v)).toBe('/');
  });
});
