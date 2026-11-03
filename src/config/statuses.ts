// Task statuses: exactly these three (AGENTS.md §4). Colours: --status-<id with dashes>.
export const TASK_STATUSES = [
  { id: 'not_started', label: 'Not started' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'done', label: 'Done' },
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number]['id'];

export function statusLabel(id: TaskStatus): string {
  return TASK_STATUSES.find((s) => s.id === id)?.label ?? id;
}
