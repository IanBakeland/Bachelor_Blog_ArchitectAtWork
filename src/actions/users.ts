import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { updateUserPhoto } from '../lib/server/repos/users';
import { isOwnAvatarUrl } from '../lib/server/upload-policy';
import { requireEditor } from './guard';

export const users = {
  /** Set (url) or remove (null) the logged-in editor's own profile photo. */
  updatePhoto: defineAction({
    input: z.object({ url: z.url().nullable() }),
    handler: async ({ url }, context) => {
      const user = requireEditor(context);
      if (url !== null && !isOwnAvatarUrl(url, user.uid)) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: 'That photo is not in your avatar folder.',
        });
      }
      await updateUserPhoto(user.uid, url);
      return { photoUrl: url };
    },
  }),
};
