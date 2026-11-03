import type { CSSProperties } from 'react';
import './avatar.css';

export interface AvatarPerson {
  name: string;
  initials: string;
  /** Key of a --person-<key> token, e.g. "ian". */
  color: string;
  photoUrl?: string;
}

type Size = 'sm' | 'md' | 'lg';

export function Avatar({
  person,
  size = 'md',
  decorative = false,
}: {
  person: AvatarPerson;
  size?: Size;
  decorative?: boolean;
}) {
  // Fallback keeps unknown colours (future members) visible instead of transparent.
  const style = {
    '--avatar-color': `var(--person-${person.color}, var(--color-text-muted))`,
  } as CSSProperties;
  const label = decorative ? undefined : person.name;
  return (
    <span
      className={`avatar${size === 'md' ? '' : ` avatar--${size}`}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={decorative || undefined}
      title={person.name}
    >
      {person.photoUrl ? <img src={person.photoUrl} alt="" /> : person.initials}
    </span>
  );
}

/** Overlapping avatars, e.g. task assignees. Shows "+n" beyond `max`. */
export function AvatarStack({
  people,
  max = 4,
  size = 'sm',
}: {
  people: AvatarPerson[];
  max?: number;
  size?: Size;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="avatar-stack" role="group" aria-label={people.map((p) => p.name).join(', ')}>
      {shown.map((p) => (
        <Avatar key={p.name} person={p} size={size} decorative />
      ))}
      {rest > 0 && <span className="avatar-stack__more">+{rest}</span>}
    </span>
  );
}
