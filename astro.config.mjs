// @ts-check
import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';

const publicClient = {
  context: /** @type {const} */ ('client'),
  access: /** @type {const} */ ('public'),
};
const serverSecret = {
  context: /** @type {const} */ ('server'),
  access: /** @type {const} */ ('secret'),
};

// https://astro.build/config
export default defineConfig({
  output: 'server',
  devToolbar: { enabled: false },
  // Start loading a page when a link is hovered/focused, so the click feels instant.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: {
    // gsap ships ESM .js files without "type": "module"; Node on Vercel loads them as CommonJS
    // and the named import fails (500). Bundle it into the server build instead.
    ssr: { noExternal: ['gsap'] },
    // Pre-bundle browser deps used by islands, so the dev server doesn't
    // force-reload a page the first time one of them is seen (flaky e2e).
    optimizeDeps: {
      include: [
        'firebase/app',
        'firebase/auth',
        '@vercel/blob/client',
        '@tiptap/core',
        '@tiptap/react',
        '@tiptap/react/menus',
        '@tiptap/starter-kit',
        '@tiptap/markdown',
        '@tiptap/extensions',
        '@tiptap/extension-list',
        '@tiptap/extension-table',
        '@tiptap/extension-code-block-lowlight',
        '@tiptap/extension-drag-handle-react',
        '@tiptap/suggestion',
        '@floating-ui/dom',
        'lowlight',
        '@dnd-kit/core',
        '@dnd-kit/sortable',
        '@dnd-kit/utilities',
      ],
    },
  },
  integrations: [react()],
  adapter: vercel(),
  env: {
    schema: {
      // Public Firebase web config (safe in the browser bundle).
      PUBLIC_FIREBASE_API_KEY: envField.string(publicClient),
      PUBLIC_FIREBASE_AUTH_DOMAIN: envField.string(publicClient),
      PUBLIC_FIREBASE_PROJECT_ID: envField.string(publicClient),
      PUBLIC_FIREBASE_APP_ID: envField.string(publicClient),
      USE_FIREBASE_EMULATORS: envField.boolean({ ...publicClient, default: false }),
      // Server-only.
      FIREBASE_SERVICE_ACCOUNT_BASE64: envField.string({ ...serverSecret, optional: true }),
      BLOB_READ_WRITE_TOKEN: envField.string({ ...serverSecret, optional: true }),
      // Gmail account + app password for the 'new post' mail. Unset = no mail.
      GMAIL_USER: envField.string({ ...serverSecret, optional: true }),
      GMAIL_APP_PASSWORD: envField.string({ ...serverSecret, optional: true }),
      SITE_NOINDEX: envField.boolean({ context: 'server', access: 'public', default: true }),
      SESSION_COOKIE_NAME: envField.string({
        context: 'server',
        access: 'public',
        default: 'session',
      }),
    },
  },
});
