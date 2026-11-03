// Fixed primary categories (AGENTS.md §4). Colours live in tokens.css as --cat-<id>.
export const CATEGORIES = [
  { id: 'ux', label: 'UX' },
  { id: 'design', label: 'Design' },
  { id: 'development', label: 'Development' },
] as const;

export type Category = (typeof CATEGORIES)[number]['id'];

export function categoryLabel(id: Category): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
