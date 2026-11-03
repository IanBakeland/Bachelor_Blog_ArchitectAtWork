import { getSchema, type JSONContent } from '@tiptap/core';
import { contentExtensions } from './extensions';

let schema: ReturnType<typeof getSchema> | undefined;

/** True when the JSON is a valid document for our editor schema (unknown nodes/marks are rejected). */
export function isValidDoc(doc: unknown): doc is JSONContent {
  try {
    schema ??= getSchema(contentExtensions);
    schema.nodeFromJSON(doc).check();
    return true;
  } catch {
    return false;
  }
}
