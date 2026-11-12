import nodemailer from 'nodemailer';
import { GMAIL_APP_PASSWORD, GMAIL_USER } from 'astro:env/server';
import { SITE } from '../../config/site';
import { adminAuth } from './firebase-admin';
import { getUser, listActiveUsers } from './repos/users';

/**
 * Mails every active team member that a post was just published.
 * Emails come from Firebase Auth (never stored in Firestore). Never throws: a failed mail
 * must not fail the publish. Without GMAIL_USER/GMAIL_APP_PASSWORD it does nothing.
 */
export async function notifyPostPublished(
  post: { title: string; slug: string; excerpt: string; authorId: string },
  origin: string,
): Promise<void> {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return;
  try {
    const [members, author] = await Promise.all([listActiveUsers(), getUser(post.authorId)]);
    const { users } = await adminAuth.getUsers(members.map((m) => ({ uid: m.id })));
    const to = users.flatMap((u) => (u.email ? [u.email] : []));
    if (to.length === 0) return;
    const url = `${origin}/blog/${post.slug}`;
    await nodemailer
      .createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } })
      .sendMail({
        from: `${SITE.name} <${GMAIL_USER}>`,
        bcc: to,
        subject: `New post: ${post.title}`,
        text: [
          `${author?.displayName ?? 'Someone'} published a new post on ${SITE.name}.`,
          '',
          post.title,
          post.excerpt,
          '',
          url,
        ].join('\n'),
      });
  } catch (err) {
    console.error('[notify] publish mail failed', err);
  }
}
