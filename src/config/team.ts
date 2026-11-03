// The team as shown in static places (footer, seed script). Live profile data
// (photos, active flag) comes from Firestore users/{uid} once auth exists.
export const TEAM = [
  {
    key: 'ian',
    displayName: 'Ian',
    fullName: 'Ian Bakeland',
    thesisRole: 'Development',
    initials: 'IB',
    color: 'ian',
  },
  {
    key: 'luna',
    displayName: 'Luna',
    fullName: 'Luna Ben Elfkih',
    thesisRole: 'UX',
    initials: 'LB',
    color: 'luna',
  },
  {
    key: 'indi',
    displayName: 'Indi',
    fullName: 'Indi Watté',
    thesisRole: 'Design',
    initials: 'IW',
    color: 'indi',
  },
] as const;
