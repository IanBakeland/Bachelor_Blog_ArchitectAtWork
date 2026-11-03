import type { APIRoute } from 'astro';
import { BLOB_READ_WRITE_TOKEN } from 'astro:env/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { uploadPolicy } from '../../lib/server/upload-policy';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Issues short-lived Vercel Blob client-upload tokens. The browser then uploads
 * straight to Blob (no 4.5 MB function limit). Type and size limits are baked
 * into the token, so Blob itself rejects anything else.
 */
export const POST: APIRoute = async ({ request, locals }) => {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body || body.type !== 'blob.generate-client-token') {
    return json({ error: 'Unsupported upload request.' }, 400);
  }

  // Check before touching Blob, so refusals get a clear status code.
  const decision = uploadPolicy(locals.user, body.payload.pathname);
  if (!decision.ok) return json({ error: decision.error }, decision.status);

  if (!BLOB_READ_WRITE_TOKEN) {
    return json(
      { error: 'Image uploads are not configured (BLOB_READ_WRITE_TOKEN missing).' },
      503,
    );
  }

  const response = await handleUpload({
    body,
    request,
    token: BLOB_READ_WRITE_TOKEN,
    onBeforeGenerateToken: async (pathname) => {
      const again = uploadPolicy(locals.user, pathname); // defence in depth
      if (!again.ok) throw new Error(again.error);
      return { ...again.options, tokenPayload: JSON.stringify({ uid: locals.user?.uid }) };
    },
  });
  return json(response);
};
