// One-off: put the Figma "Project Planning scrum -DEV" roadmap (board fqtPcX8JBUndGGZthVhVuw,
// section 831:10435) into the planning. Category development, assigned to Ian + Indi, status
// not started. Doc IDs are fixed (dev-roadmap-<slug>), so re-running skips what exists and never
// overwrites progress. Missing tags are created.
//
//   npx tsx --env-file=.env scripts/import-dev-roadmap.ts           # emulator, list only
//   npx tsx scripts/import-dev-roadmap.ts --apply                   # production (see README), for real
import { FieldValue } from 'firebase-admin/firestore';
import type { TagColor } from '../src/config/site';
import { slugify } from '../src/lib/slug';
import { weekStart } from '../src/lib/time/weeks';
import { db, printTarget } from './lib/admin';

printTarget();
const apply = process.argv.includes('--apply');

/** Every tag this roadmap uses. Missing ones are created; existing ones are left alone. */
const TAGS: Record<string, TagColor> = {
  Testing: 'sand',
  Planning: 'lilac',
  'Expert feedback': 'sand',
  'Client feedback': 'stone',
  Budget: 'sage',
  Materials: 'sky',
  'Feedback coach': 'rose',
  Presentation: 'sky',
  Flow: 'lilac',
  Kinect: 'sky',
  Portal: 'lilac',
  Touchscreen: 'sage',
  Data: 'sand',
  Hardware: 'stone',
  Sound: 'rose',
  Stability: 'sage',
  Documentation: 'sky',
  Deliverable: 'rose',
};

// Project weeks (SITE.projectStart = week 1 on 26 Oct). Figma sprint → week:
// "Now · 22 Nov" = W4, Sprint 2 (23–29 Nov) = W5, Sprint 3 (30 Nov–6 Dec) = W6,
// Sprint 4 (7–13 Dec) = W7, Sprint 5 (14–17 Dec) = W8.
const W4 = '2026-11-16';
const W5 = '2026-11-23';
const W6 = '2026-11-30';
const W7 = '2026-12-07';
const W8 = '2026-12-14';

type Item = { week: string; title: string; description: string; tags: string[]; due?: string };

const ITEMS: Item[] = [
  // Week 4 · close week 4: start next week with clear questions for the client and the expert desk.
  {
    week: W4,
    title: 'Collect the next steps from the tests',
    description:
      'Go through all test results, gather the next steps and decide what is still relevant to test.',
    tags: ['testing', 'planning'],
  },
  {
    week: W4,
    title: 'Prepare 3 questions for the expert desk',
    description: 'Real touchscreen vs Kinect touch, curved portal tracking, and sound.',
    tags: ['expert-feedback', 'touchscreen', 'portal', 'sound'],
  },
  {
    week: W4,
    title: 'Prepare the client call',
    description:
      'Prices for option A, access to the material data, and whether a software expert can help.',
    tags: ['client-feedback', 'budget', 'data'],
  },
  {
    week: W4,
    due: '2026-11-22',
    title: 'Deliverable: updated dashboard + questions ready',
    description:
      'Week 4 goal: start next week with clear questions for the client and the expert desk.',
    tags: ['deliverable'],
  },

  // Week 5 · Sprint 2 "Prove each zone": every zone works on its own at small scale.
  {
    week: W5,
    title: 'Client call: prices, data access and software expert',
    description:
      'Ask for the prices, access to the material data and the software expert. Agree on a date for the hardware choice and ask for an in-person meeting next week.',
    tags: ['client-feedback', 'budget', 'hardware', 'data'],
  },
  {
    week: W5,
    title: 'Touchscreen: build the filter system',
    description: 'Build the filter system for the material cards on the touch wall (zone 3).',
    tags: ['touchscreen'],
  },
  {
    week: W5,
    title: 'Material cards: test with the .xlsx data',
    description:
      'Send the data from the .xlsx file to the cards. Decide what each card shows: name, category, short text and where it is at the fair.',
    tags: ['data', 'materials', 'touchscreen'],
  },
  {
    week: W5,
    title: 'Portal test: cardboard arch with a side Kinect',
    description:
      'Build a cardboard arch with a Kinect attached to the side. The particles on the computer react to that Kinect.',
    tags: ['portal', 'kinect', 'testing'],
  },
  {
    week: W5,
    title: 'Measure how long people stay in the portal',
    description:
      'Test and measure how long people stay inside the portal. Goal: they keep walking after interacting with it.',
    tags: ['portal', 'testing'],
  },
  {
    week: W5,
    title: 'Group test: 3–6 people in front of the Kinect',
    description: 'Test 3 to 6 people overlapping in front of the Kinect.',
    tags: ['kinect', 'testing'],
  },
  {
    week: W5,
    title: 'Hall: people count drives particles and sound',
    description:
      'Count people (1, 3, 6) and let the count drive the particle movement and the ambient sound. Check if people really notice the particles following them.',
    tags: ['kinect', 'sound', 'testing'],
  },
  {
    week: W5,
    title: 'Test sound with multiple speakers',
    description:
      'Test sound with speakers from left to right. How does the sound work with several people at once?',
    tags: ['sound', 'testing'],
  },
  {
    week: W5,
    title: 'Touchscreen: test the filter system with people',
    description: 'Let people use the filter system and note where they hesitate.',
    tags: ['touchscreen', 'testing'],
  },
  {
    week: W5,
    title: 'Blog and planning ready for the coach meeting',
    description: 'Complete the blog and the planning before the weekly coach meeting.',
    tags: ['feedback-coach', 'planning'],
  },
  {
    week: W5,
    title: 'Expert desk BAP: dashboard, tests and questions',
    description:
      'Show the dashboard and the tests and ask our questions. Write a blog post about it afterwards.',
    tags: ['expert-feedback', 'presentation'],
  },
  {
    week: W5,
    due: '2026-11-29',
    title: 'Deliverable: a small working version of every zone',
    description:
      'Every zone works on its own with its own interactions, plus the expert desk feedback on the approach.',
    tags: ['deliverable'],
  },

  // Week 6 · Sprint 3 "Connect & test with people": one system, tested with real people on 4 Dec.
  {
    week: W6,
    title: 'Client call: choose the hardware (pack A / B / C)',
    description:
      'Choose the hardware from pack A, B or C. No prices yet? Choose on estimates and write that down.',
    tags: ['client-feedback', 'hardware', 'budget'],
  },
  {
    week: W6,
    title: 'Client visit: walk through the flow in VR (to be confirmed)',
    description:
      'Not confirmed yet. Go over the whole flow in virtual reality and get feedback on the touchpoints.',
    tags: ['client-feedback', 'flow'],
  },
  {
    week: W6,
    title: 'Draw the architecture of the setup',
    description:
      'Draw how everything is connected: which computer runs which screen and where the Kinects plug in.',
    tags: ['hardware', 'documentation'],
  },
  {
    week: W6,
    title: "Data pipeline: A@W's material data into the cards",
    description:
      "Put A@W's real material info into the cards (their Excel → our code). Count how often each material is opened, and in which zone.",
    tags: ['data', 'materials'],
  },
  {
    week: W6,
    title: 'Test on a real screen: smoothness and readability',
    description:
      'Do the particles move smoothly without stuttering? Can you read the cards from 3 m and from 1 m away?',
    tags: ['testing', 'hardware'],
  },
  {
    week: W6,
    title: 'Fallback mode per zone',
    description: 'Decide what each zone shows when the camera fails or nobody is there.',
    tags: ['stability', 'kinect'],
  },
  {
    week: W6,
    title: 'Write the test plan with Luna',
    description:
      'Tasks for the testers and what we measure: did they notice the wall, time to the first gesture, time to find a material.',
    tags: ['testing', 'planning'],
  },
  {
    week: W6,
    due: '2026-12-04',
    title: 'Testing moment with people (4 Dec)',
    description: 'Run the test in pairs. Log every bug and every moment people get stuck.',
    tags: ['testing'],
  },
  {
    week: W6,
    title: 'Triage the test results',
    description: 'Sort every finding into must fix, nice to have or drop.',
    tags: ['testing', 'planning'],
  },
  {
    week: W6,
    due: '2026-12-06',
    title: 'Deliverable: connected prototype tested with people',
    description:
      'The three zones run as one system, tested with real people, with the test results written down.',
    tags: ['deliverable'],
  },

  // Week 7 · Sprint 4 "Expo-proof": runs a full expo day on its own. No new features after Friday.
  {
    week: W7,
    title: 'Client call: show the test results',
    description:
      'Show the test results. Confirm the hardware and what the client needs from us in December.',
    tags: ['client-feedback', 'hardware'],
  },
  {
    week: W7,
    title: 'Long-run test: 10–12 h with auto-restart',
    description:
      'Let the installation run for 10 to 12 hours. After a crash it must restart by itself within 30 seconds.',
    tags: ['stability', 'testing'],
  },
  {
    week: W7,
    title: 'Handover package for A@W',
    description:
      'So A@W can continue without us: how to install and start it, a step-by-step setup guide for the fair, a drawing of how everything is connected, the screen settings and the final hardware list.',
    tags: ['documentation', 'hardware'],
  },
  {
    week: W7,
    title: 'Record a backup video of the full journey',
    description: 'A recording of the full visitor journey, in case the live demo fails.',
    tags: ['presentation'],
  },
  {
    week: W7,
    title: 'Blog check before the jury',
    description:
      'Posts filterable on UX / DEV / DESIGN, time tracking complete, AI use noted per post, team roles visible.',
    tags: ['documentation', 'planning'],
  },
  {
    week: W7,
    title: 'Expert desk BAP: jury demo and technical story',
    description: 'Run through the jury demo and the technical story.',
    tags: ['expert-feedback', 'presentation'],
  },
  {
    week: W7,
    due: '2026-12-13',
    title: 'Deliverable: stable build, road to April, handover package, backup video',
    description: 'Runs a full expo day on its own. Stop building new features on Friday 11 Dec.',
    tags: ['deliverable', 'stability'],
  },

  // Week 8 · Sprint 5 "Jury week": a live demo that works first time, with a backup ready.
  {
    week: W8,
    title: 'Rehearse in the jury setup',
    description:
      'Small version with the projector or screen and the touchscreen. Time the build-up and the full demo.',
    tags: ['presentation', 'hardware'],
  },
  {
    week: W8,
    title: 'Hand in code, README, technical docs and blog',
    description:
      'The code with a README on how to run it, the technical documentation and the blog.',
    tags: ['documentation'],
  },
  {
    week: W8,
    due: '2026-12-17',
    title: 'Deliverable: live jury demo + handed-in code and docs',
    description: 'A live demo that works the first time, with a backup ready.',
    tags: ['deliverable', 'presentation'],
  },
];

// Sanity: weeks are Mondays, due dates fall inside their week, IDs are unique.
const ids = new Set<string>();
for (const it of ITEMS) {
  if (weekStart(it.week) !== it.week) throw new Error(`Not a Monday: ${it.week}`);
  if (it.due && weekStart(it.due) !== it.week) throw new Error(`Due outside its week: ${it.title}`);
  const id = `dev-roadmap-${slugify(it.title)}`;
  if (ids.has(id)) throw new Error(`Duplicate id ${id}`);
  ids.add(id);
}

const [users, tags, tasks] = await Promise.all([
  db.collection('users').get(),
  db.collection('tags').get(),
  db.collection('tasks').get(),
]);
const uid = (name: string): string => {
  const u = users.docs.find((d) => d.get('displayName') === name);
  if (!u) throw new Error(`No user "${name}"`);
  return u.id;
};
const ian = uid('Ian');
const indi = uid('Indi');

const tagIds = new Set(tags.docs.map((d) => d.id));
const newTags = Object.entries(TAGS).filter(([name]) => !tagIds.has(slugify(name)));
const known = new Set(Object.keys(TAGS).map((n) => slugify(n)));
const unknown = [...new Set(ITEMS.flatMap((i) => i.tags))].filter((t) => !known.has(t));
if (unknown.length) throw new Error(`Tags missing from TAGS: ${unknown.join(', ')}`);

const existing = new Set(tasks.docs.map((d) => d.id));
let order = Math.max(
  0,
  ...tasks.docs.filter((d) => d.get('status') === 'not_started').map((d) => Number(d.get('order'))),
);

console.log(`New tags: ${newTags.map(([n]) => n).join(', ') || 'none'}`);
const batch = db.batch();
for (const [name, color] of newTags)
  batch.create(db.collection('tags').doc(slugify(name)), {
    name,
    slug: slugify(name),
    color,
    createdBy: ian,
    createdAt: FieldValue.serverTimestamp(),
  });

let created = 0;
for (const it of ITEMS) {
  const id = `dev-roadmap-${slugify(it.title)}`;
  if (existing.has(id)) {
    console.log(`  skip (exists)  ${it.title}`);
    continue;
  }
  console.log(
    `  ${it.week}${it.due ? ` due ${it.due}` : ''}  ${it.title}  [${it.tags.join(', ')}]`,
  );
  batch.create(db.collection('tasks').doc(id), {
    title: it.title,
    description: it.description,
    status: 'not_started',
    assigneeIds: [ian, indi],
    category: 'development',
    tagIds: it.tags,
    week: it.week,
    ...(it.due ? { dueDate: it.due } : {}),
    order: ++order,
    createdBy: ian,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  created++;
}
console.log(`\n${created} of ${ITEMS.length} tasks to create.`);

if (!apply) console.log('Nothing changed. Add --apply to write.');
else if (created || newTags.length) {
  await batch.commit();
  console.log(`Created ${created} tasks and ${newTags.length} tags.`);
}
process.exit(0);
