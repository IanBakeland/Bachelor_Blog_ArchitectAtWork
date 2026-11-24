import type { TagColor } from '../../config/site';
import type { AvatarPerson } from '../ui/Avatar';

export type Person = AvatarPerson & { id: string; active: boolean };
export type TagOption = { id: string; name: string; color: TagColor };
export type PostOption = { id: string; title: string; slug?: string };
export type TaskEntry = {
  id: string;
  userIds: string[];
  date: string;
  durationMinutes: number;
  description: string;
};
