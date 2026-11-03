import type { AvatarPerson } from '../components/ui/Avatar';
import type { User } from './models';

export function personOf(
  user: Pick<User, 'fullName' | 'displayName' | 'initials' | 'color' | 'photoUrl'>,
): AvatarPerson {
  return {
    name: user.fullName || user.displayName,
    initials: user.initials,
    color: user.color,
    ...(user.photoUrl ? { photoUrl: user.photoUrl } : {}),
  };
}
