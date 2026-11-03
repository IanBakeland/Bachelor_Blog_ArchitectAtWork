// All server mutations live here (AGENTS.md §2). Each handler calls requireEditor().
import { tags } from './tags';
import { users } from './users';

export const server = { tags, users };
