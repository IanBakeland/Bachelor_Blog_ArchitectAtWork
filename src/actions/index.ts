// All server mutations live here (AGENTS.md §2). Each handler calls requireEditor().
import { posts } from './posts';
import { tags } from './tags';
import { timeEntries } from './timeEntries';
import { users } from './users';

export const server = { posts, tags, timeEntries, users };
