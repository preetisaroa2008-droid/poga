// sampleEntries.ts
// A pretend two weeks of journal entries, so you can see what the
// Journal and Moods screens look like before you've used Poga much.
// You can remove them any time from the Moods screen.

import { detectEmotions } from './emotions';
import { JournalEntry, makeId } from './journal';
import { buildPogaResponse } from './pogaVoice';

const DAY = 24 * 60 * 60 * 1000;

// [days ago, hour, minute, what was said]
const SAMPLES: [number, number, number, string][] = [
  [13, 22, 40, "honestly such a long day. lectures back to back and i'm so tired, i just want to sleep"],
  [12, 13, 5, "got so much done this morning but now i'm exhausted and it's only lunchtime"],
  [11, 21, 15, 'had dinner with my best friend and laughed so much. really needed that, feeling grateful'],
  [10, 23, 50, "can't sleep. stressing about the assignment deadline, i feel so behind"],
  [9, 19, 30, 'my manager was so rude at work today, i am actually fed up'],
  [8, 13, 20, 'really productive morning at uni but now i have no energy at all'],
  [7, 20, 10, 'quiet cosy night in, made pasta and watched a movie. feeling calm'],
  [6, 22, 5, "nobody replied in the group chat and i feel kind of left out and lonely"],
  [5, 12, 50, 'so tired again. i keep crashing around lunch'],
  [4, 18, 40, 'I GOT THE INTERNSHIP!!! omg i am so excited i cannot believe it'],
  [3, 21, 30, 'mum called and we talked for ages, i miss home but it made me happy'],
  [2, 23, 15, "exam tomorrow and i'm so anxious, overthinking everything"],
  [1, 14, 0, 'exam went good actually! proud of myself, a bit drained now though'],
  [0, 9, 30, 'slept well for once, feeling calm and ready for the day'],
];

export function makeSampleEntries(now = Date.now()): JournalEntry[] {
  const entries: JournalEntry[] = [];
  // Oldest first, so each entry can "remember" the ones before it.
  for (const [daysAgo, hour, minute, text] of SAMPLES) {
    const d = new Date(now - daysAgo * DAY);
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() > now) d.setTime(now - 60 * 60 * 1000);

    const reading = detectEmotions(text);
    const history = [...entries].reverse(); // newest first
    const reply = buildPogaResponse(text, reading, history, d.getTime());
    entries.push({
      id: makeId() + daysAgo,
      createdAt: d.getTime(),
      text,
      spoken: true,
      primary: reading.primary,
      emotions: reading.top.map((id) => ({ id, score: reading.scores[id] ?? 1 })),
      intensity: reading.intensity,
      valence: reading.valence,
      topics: reading.topics,
      pogaLine: reply.line,
      pogaPattern: reply.pattern,
      pogaIdeas: reply.ideas,
      sample: true,
    });
  }
  return entries.reverse();
}
