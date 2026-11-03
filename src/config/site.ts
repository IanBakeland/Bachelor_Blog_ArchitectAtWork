export const SITE = {
  name: 'Bachelorproef Blog: Architect@work',
  shortName: 'Architect@work',
  school: 'Howest · DEVINE',
  nav: [
    { href: '/', label: 'Home' },
    { href: '/blog', label: 'Blog' },
    { href: '/planning', label: 'Planning' },
    { href: '/time-tracking', label: 'Time Tracking' },
  ],
} as const;

/** Personal avatar colours available in tokens.css (--person-<key>). */
export const PERSON_COLORS = ['ian', 'luna', 'indi'] as const;

/** Free-tag palette in tokens.css (--tag-<key>, --tag-<key>-ink). */
export const TAG_COLORS = ['stone', 'sand', 'sage', 'sky', 'lilac', 'rose'] as const;
export type TagColor = (typeof TAG_COLORS)[number];
