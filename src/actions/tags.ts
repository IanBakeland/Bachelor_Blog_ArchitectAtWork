import { defineAction } from 'astro:actions';
import { createTag, listTags } from '../lib/server/repos/tags';
import { tagCreateSchema } from '../lib/validation/tag';
import { requireEditor } from './guard';

export const tags = {
  /** Public data, but only the editor UI needs it as an action. */
  list: defineAction({
    handler: async (_input, context) => {
      requireEditor(context);
      return listTags();
    },
  }),

  /** Inline "create new tag". Returns the existing tag if the name already exists (any case). */
  create: defineAction({
    input: tagCreateSchema,
    handler: async (input, context) => {
      const user = requireEditor(context);
      return createTag({ name: input.name, color: input.color, createdBy: user.uid });
    },
  }),
};
