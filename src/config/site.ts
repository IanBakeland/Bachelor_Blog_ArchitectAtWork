export const SITE = {
  name: 'Bachelorproef Blog: Architect@work',
  shortName: 'Architect@work',
  school: 'Howest · DEVINE',
  /** The research question (from the team's Notion stakeholder post). */
  researchQuestion:
    "How can the arrival zone of ARCHITECT@WORK Kortrijk change from a passive passage into an experience that expresses the event's curated identity and connects visitors from their first steps inside?",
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
