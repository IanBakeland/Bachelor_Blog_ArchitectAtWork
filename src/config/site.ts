export const SITE = {
  name: 'Thesis Blog',
  partner: 'Architect at Work',
  partnerUrl: 'https://www.architectatwork.com',
  repoUrl: 'https://github.com/IanBakeland/Bachelor_Blog_ArchitectAtWork',
  academicYear: '2026–2027',
  /** Final hand-in ('YYYY-MM-DD'): the homepage timeline runs up to this week. */
  deadline: '2026-12-16',
  /** Project start ('YYYY-MM-DD'): its week is project week 1 (homepage timeline, blog weeks). */
  projectStart: '2026-10-28',
  description:
    "A bachelor's thesis in collaboration with Architect at Work: research, design and code, documented week by week.",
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
