import { describe, expect, it } from 'vitest';
import { postInputSchema } from '../../src/lib/validation/post';

const base = {
  title: 'T',
  content: { type: 'doc' },
  status: 'draft',
};
const file = (url: string) => ({ url, path: 'files/a.pdf', name: 'a.pdf', size: 1000 });

describe('postInputSchema attachments', () => {
  it('accepts a PDF from our Blob store and defaults to []', () => {
    const blob = 'https://abc123.public.blob.vercel-storage.com/files/a-x7Yz.pdf';
    expect(postInputSchema.parse({ ...base, attachments: [file(blob)] }).attachments).toHaveLength(
      1,
    );
    expect(postInputSchema.parse(base).attachments).toEqual([]);
  });
  it.each([
    'https://evil.example/files/a.pdf',
    'javascript:alert(1)',
    'https://abc123.public.blob.vercel-storage.com/covers/a.png',
    'http://abc123.public.blob.vercel-storage.com/files/a.pdf',
  ])('rejects %s', (url) => {
    expect(postInputSchema.safeParse({ ...base, attachments: [file(url)] }).success).toBe(false);
  });
  it('allows at most 5', () => {
    const blob = 'https://abc123.public.blob.vercel-storage.com/files/a.pdf';
    const six = Array.from({ length: 6 }, () => file(blob));
    expect(postInputSchema.safeParse({ ...base, attachments: six }).success).toBe(false);
  });
});
