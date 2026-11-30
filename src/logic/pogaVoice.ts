// pogaVoice.ts
// Decides what Poga says back.
//
// Poga talks like a friend, not a therapist: it reacts honestly ("i get
// that"), looks back through your journal for patterns ("this happens to
// you a lot around lunchtime"), and gives you real options. No "that
// sounds hard, tell me more".
//
// It runs on the phone with no internet for now. Later a real AI can be
// plugged in behind buildPogaResponse() and the screens won't change.

import { EMOTIONS, EmotionId, EmotionReading, TOPIC_LABELS, TopicId } from './emotions';
import { JournalEntry } from './journal';
import { Plan, whenLabel } from './plans';
import { CRISIS_REPLY, needsCrisisSupport } from './safety';

export type PogaResponse = {
  line: string; // the main thing Poga says (also read out loud)
  pattern?: string; // what Poga noticed in your past entries
  ideas: string[]; // a few things you could do
  crisis: boolean; // true = show helplines
  isNewFriend: boolean; // true = not enough history for patterns yet
  face?: PogaFace; // a special expression for Poga (waving hello, laughing...)
  smallTalk?: boolean; // just chatting ("hi poga"), not saved to the journal
  planNote?: string; // "i've put your exam on your plans"
  followUp?: { planId: string; outcome: 'done' | 'missed' | 'unclear' };
  outOfTalks?: boolean; // today's free talks are used up: saved to the journal, short reply
};

export type PogaFace = 'hello' | 'laughing' | 'love' | 'surprised';

const DAY = 24 * 60 * 60 * 1000;

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

// ---------------------------------------------------------------------------
// 1. The first thing Poga says: an honest, friend-style reaction.
// ---------------------------------------------------------------------------
const OPENERS: Record<EmotionId, string[]> = {
  tired: [
    "i get that. you sound properly drained.",
    "yeah, i can hear it. you're running on about 4% battery.",
    "honestly, no wonder you're wiped.",
    "oof. that's a tired that goes all the way down.",
  ],
  sad: [
    "ugh, i'm sorry. that's genuinely rubbish.",
    "i get it. that's a heavy one to carry around all day.",
    "that stings. you didn't deserve that day.",
    "yeah. some days just hit harder, and this was one of them.",
  ],
  lonely: [
    "i get that. that kind of quiet is the worst.",
    "you're less alone than it feels right now. i'm literally right here.",
    "feeling left out is such a specific kind of rubbish. i'm sorry.",
  ],
  anxious: [
    "okay, i get it. that's a lot spinning around in your head at once.",
    "your brain's doing the overthinking thing, huh.",
    "that's a lot of what-ifs. most of them won't happen, promise.",
    "i can feel the stress from here. let's slow it down a bit.",
  ],
  angry: [
    "no, honestly, i'd be fuming too. you're not being dramatic.",
    "the audacity. i'm annoyed for you.",
    "yeah that's actually frustrating. let it out.",
    "okay i'm officially on your side. that's so annoying.",
  ],
  happy: [
    "wait, this is so good. i'm grinning.",
    "love this for you. genuinely.",
    "okay, main character energy today.",
    "see, this is why i like you. good days suit you.",
  ],
  excited: [
    "stop. that's huge!",
    "okay i'm literally bouncing right now.",
    "yesss. i'm so hyped for you.",
  ],
  grateful: [
    "that's really lovely. hold onto that one.",
    "this is the stuff worth writing down.",
    "aw. moments like that are everything.",
  ],
  calm: [
    "ahh, a soft day. we love a soft day.",
    "this feels peaceful. i'm into it.",
    "nice and steady. honestly that's underrated.",
  ],
  neutral: [
    "got it. a regular day is still a day worth saving.",
    "noted. not every day needs to be dramatic.",
    "okay, saved. thanks for checking in with me.",
  ],
};

// Special combinations that deserve their own reaction.
function comboOpener(reading: EmotionReading, hour: number): string | null {
  const has = (id: EmotionId) => reading.top.includes(id);
  const good = has('happy') || has('excited');
  if (has('tired') && good) {
    const early = hour >= 9 && hour < 16;
    return early
      ? `i get that. you've had a really productive day, so of course your battery's low, and it's only ${formatHour(hour)}.`
      : "i get that. you got a lot done today, so of course you're running on empty now.";
  }
  if (has('anxious') && has('tired')) return "i get it. stress is exhausting on its own, and you've got both going on.";
  if (has('angry') && has('sad')) return "yeah, i get that. when you're upset and annoyed at the same time it's a lot.";
  if (has('lonely') && has('sad')) return "i'm sorry. feeling alone on a sad day is the worst combo.";
  return null;
}

// ---------------------------------------------------------------------------
// 2. Looking back: patterns from your journal.
// ---------------------------------------------------------------------------
function timeOfDay(hour: number): string {
  if (hour >= 5 && hour < 11) return 'in the morning';
  if (hour >= 11 && hour < 15) return 'around midday';
  if (hour >= 15 && hour < 18) return 'in the afternoon';
  if (hour >= 18 && hour < 22) return 'in the evening';
  return 'late at night';
}

function formatHour(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${hour < 12 ? 'am' : 'pm'}`;
}

function relativeDay(time: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (days <= 0) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 7) return new Date(time).toLocaleDateString('en-AU', { weekday: 'long' }).toLowerCase();
  return `${days} days ago`;
}

export function startOfDay(time: number): number {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function mostCommon<T>(items: T[]): { value: T; count: number } | null {
  const counts = new Map<T, number>();
  items.forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1));
  let best: { value: T; count: number } | null = null;
  counts.forEach((count, value) => {
    if (!best || count > best.count) best = { value, count };
  });
  return best;
}

const MIN_ENTRIES_FOR_PATTERNS = 3;

function findPattern(reading: EmotionReading, history: JournalEntry[], now: number): { text: string; frequent: boolean } | null {
  const label = EMOTIONS[reading.primary].label;
  if (reading.primary === 'neutral') return null;

  const recent = history.filter((e) => now - e.createdAt < 30 * DAY);
  const same = recent.filter((e) => e.emotions.slice(0, 2).some((x) => x.id === reading.primary));
  const positive = EMOTIONS[reading.primary].valence > 0;

  if (same.length === 0) {
    return positive
      ? { text: `first time you've sounded this ${label} in a while. noting it down so we can find what made it happen.`, frequent: false }
      : { text: `this isn't something you've told me about much lately, so it's probably today being a lot, not a pattern.`, frequent: false };
  }

  const when = mostCommon(same.map((e) => timeOfDay(new Date(e.createdAt).getHours())));
  const topic = mostCommon(same.flatMap((e) => e.topics));
  const last = same[0];
  const count = same.length + 1; // including today
  const days = Math.max(1, Math.ceil((now - same[same.length - 1].createdAt) / DAY));

  const parts: string[] = [];
  if (count >= 3) {
    parts.push(
      positive
        ? `you've felt ${label} ${count} times in the last ${days} days. that's a really good streak.`
        : `this actually happens to you quite a bit. you've felt ${label} ${count} times in the last ${days} days`,
    );
  } else {
    parts.push(`you felt like this ${relativeDay(last.createdAt, now)} too`);
  }
  if (!positive) {
    if (when && when.count >= 2) parts[parts.length - 1] += `, mostly ${when.value}`;
    if (topic && topic.count >= 2) parts[parts.length - 1] += `, and ${TOPIC_LABELS[topic.value]} keeps coming up`;
  } else if (topic && topic.count >= 2) {
    parts.push(`${TOPIC_LABELS[topic.value]} seems to be a big part of your good days.`);
  }
  const text = parts.map((p) => (/[.!?]$/.test(p) ? p : p + '.')).join(' ');
  return { text, frequent: count >= 3 };
}

function newFriendLine(reading: EmotionReading): string {
  const label = EMOTIONS[reading.primary].label;
  const feeling = reading.primary === 'neutral' ? 'like this' : label;
  return `i'd usually look back at your entries to see when you feel ${feeling}, but we've only just met, so i don't have your patterns yet. keep talking to me and i'll start spotting them.`;
}

// ---------------------------------------------------------------------------
// 3. What you could do about it.
// ---------------------------------------------------------------------------
function ideasFor(reading: EmotionReading, hour: number, frequent: boolean, topics: TopicId[]): string[] {
  const daytime = hour >= 9 && hour < 17;
  const late = hour >= 22 || hour < 5;
  switch (reading.primary) {
    case 'tired': {
      const list = daytime
        ? [
            'listen to your body: a 20 minute nap or a slow walk, then see how you feel.',
            "or push through now and get to bed early tonight. that's the better move if you want to fix your sleep cycle.",
            'drink some water and eat something. energy dips at this time of day are really common.',
          ]
        : [
            'phone down soon and get into bed. you deserve the rest.',
            "write down tomorrow's one big thing so your brain can switch off.",
          ];
      if (frequent) list.push("since it keeps happening, try the same bedtime for a few nights and i'll tell you if it helps.");
      return list;
    }
    case 'sad':
      return [
        'do one small comforting thing tonight: a hot shower, tea, your comfort show.',
        "text one person you feel safe with, even if it's just 'rough day'.",
        "it's okay to let today just be a bad day. tomorrow's a fresh page.",
      ];
    case 'lonely':
      return [
        'message someone, even a meme counts as reaching out.',
        'get out of the house tomorrow, even a café or the library helps.',
        "and i'm here every night. you can always talk to me.",
      ];
    case 'anxious':
      return [
        'breathe in for 4, hold for 4, out for 6. do it three times with me.',
        'say the worries out loud to me, then pick the one thing you can actually do tomorrow.',
        topics.includes('study') || topics.includes('work')
          ? "break the big task into one tiny first step. just the first step, that's it."
          : late
            ? "nothing gets solved at this hour. it'll look smaller in the morning, promise."
            : 'get some fresh air for five minutes, it really does help.',
      ];
    case 'angry':
      return [
        'let it all out here first, then decide tomorrow if it deserves a reply.',
        'move your body: a fast walk, a shower, a scream into a pillow. no judgement.',
        "maybe don't send that text tonight.",
      ];
    case 'happy':
    case 'excited':
      return [
        'tell someone who would be hyped for you.',
        "remember what made today good, so we can do more of it.",
      ];
    case 'grateful':
      return ["tell them you appreciated it, it'll make their day too."];
    case 'calm':
      return ['keep the evening slow. this is a good baseline to remember.'];
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// Putting it together.
// ---------------------------------------------------------------------------
export function buildPogaResponse(text: string, reading: EmotionReading, history: JournalEntry[], now = Date.now()): PogaResponse {
  if (needsCrisisSupport(text)) {
    return { line: CRISIS_REPLY, ideas: [], crisis: true, isNewFriend: false };
  }

  const hour = new Date(now).getHours();
  const opener = comboOpener(reading, hour) ?? pick(OPENERS[reading.primary]);

  // If there's anything rough in there (like "productive but tired"),
  // that's what Poga looks for patterns in and gives ideas for.
  const rough = reading.top.find((id) => EMOTIONS[id].valence < 0);
  reading = { ...reading, primary: rough ?? reading.primary };

  const isNewFriend = history.length < MIN_ENTRIES_FOR_PATTERNS;
  const found = isNewFriend ? null : findPattern(reading, history, now);
  const pattern = isNewFriend ? (reading.primary === 'neutral' ? undefined : newFriendLine(reading)) : found?.text;

  const ideas = ideasFor(reading, hour, found?.frequent ?? false, reading.topics);
  return { line: opener, pattern, ideas, crisis: false, isNewFriend };
}

// ---------------------------------------------------------------------------
// Small talk: "hi poga", "how are you?", "haha". Poga answers like a friend,
// and never quite the same way twice.
// ---------------------------------------------------------------------------
const recentlySaid: string[] = [];
function fresh(list: string[]): string {
  const options = list.filter((l) => !recentlySaid.includes(l));
  const line = pick(options.length ? options : list);
  recentlySaid.push(line);
  if (recentlySaid.length > 12) recentlySaid.shift();
  return line;
}

const HELLOS = [
  "hiii! you're here. how's it going?",
  'hey you! i was literally just thinking about you.',
  "oh hi! okay, i'm all ears. what's up?",
  'heyyy. come, tell me everything.',
  "hello hello! what's the vibe today?",
  'there you are! how was your day, really?',
  "yay, it's you. what are we talking about tonight?",
];

const HOW_AM_I = [
  'honestly? pretty good. i spent the day sorting your memories by colour. how about you?',
  'i counted every star on this screen while you were gone. twice. how was your day?',
  "i'm doing great now that you're here. what's going on with you?",
  "a little sleepy, not gonna lie. but i perked right up when you opened the app. you?",
  "i've been practising my nod. it's getting really good. anyway, how are YOU?",
  'i tried to learn to whistle today, but turns out i have no lips. how are you going?',
  'living my best little blob life. how is yours going?',
  "i'm good! i was floating around waiting for you, which is basically my hobby. how are you?",
  "pretty chill. i had a quiet one. i'd rather hear about your day though.",
  "i'm good, thanks for asking. most people don't ask the blob. how are you feeling?",
];

const THANKS = [
  "aw, stop. that's what i'm here for.",
  "anytime. seriously, i've got you.",
  "you're making me blush. look, i'm literally pink.",
  'always. you know where to find me.',
];

const LAUGHS = ["hahaha okay that got me.", "lmao. you're ridiculous, i love it.", "ha! okay, you're funny tonight.", "stop, i'm wobbling from laughing."];

const WHO_AM_I = [
  "i'm Poga! your little AI friend. you talk, i listen, i remember things for you, and i spot your patterns. i'm not a therapist, just a friend who's always around.",
  "i'm Poga, the blob who lives in your phone. i keep your journal, remember your plans, and i'm always up for a chat.",
];

const short = (text: string, words: number) => text.trim().split(/\s+/).length <= words;

export function smallTalk(text: string, history: JournalEntry[], plans: Plan[], now = Date.now()): PogaResponse | null {
  const t = text.trim().toLowerCase().replace(/[!?.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const base = { ideas: [] as string[], crisis: false, isNewFriend: history.length < MIN_ENTRIES_FOR_PATTERNS, smallTalk: true };

  if (/^(?:hi+|hey+|hello+|hiya|heya|yo|sup|g'?day|good (?:morning|afternoon|evening|night))(?: (?:there|poga|you|again|bestie|friend))*$/.test(t)) {
    return { ...base, line: fresh(HELLOS), face: 'hello' };
  }
  if (short(t, 12) && /\b(?:how(?:'s| is| are| r| ya)? (?:you|u|poga|ya)\b|how(?:'ve| have) you been|what(?:'s| have) you been up to|how(?:'s| is| has) poga|how was your day|you (?:ok|okay|good|alright))/.test(t)) {
    const last = history.find((e) => !e.sample && now - e.createdAt < 3 * DAY && e.primary !== 'neutral');
    if (last && Math.random() < 0.4) {
      const label = EMOTIONS[last.primary].label;
      return { ...base, line: `i'm good! but i've been thinking about you feeling ${label} ${relativeDay(last.createdAt, now)}. how are you now?`, face: 'hello' };
    }
    return { ...base, line: fresh(HOW_AM_I), face: 'hello' };
  }
  if (short(t, 8) && /^(?:thanks|thank you|ty|thx|love you|ily|you're the best|youre the best|you're cute|youre cute)\b/.test(t)) {
    return { ...base, line: fresh(THANKS), face: 'love' };
  }
  if (short(t, 6) && /^(?:ha(?:ha)+|lol+|lmao+|hehe+|😂)/.test(t)) {
    return { ...base, line: fresh(LAUGHS), face: 'laughing' };
  }
  if (short(t, 8) && /\b(?:who|what) are you\b/.test(t)) {
    return { ...base, line: pick(WHO_AM_I), face: 'hello' };
  }
  if (short(t, 12) && /\b(?:what do i have|what have i got|what's on|what is on|my plans|what are my plans|anything on)\b/.test(t)) {
    const open = plans.filter((p) => p.status === 'open');
    if (open.length === 0) return { ...base, line: "nothing on your plans right now. a free schedule, love that for you." };
    const list = open.slice(0, 3).map((p) => `${p.title.toLowerCase()} ${p.when ? whenLabel(p, now).replace(' · ', ' at ') : ''}`.trim());
    return { ...base, line: `you've got ${list.join(', ')}${open.length > 3 ? `, and ${open.length - 3} more` : ''}. it's all on your plans page.` };
  }
  return null;
}

// Something you'd say that Poga can react to with its face, live, while you
// talk (before it answers).
export function liveFace(text: string): PogaFace | null {
  const t = text.trim().toLowerCase();
  if (/^(?:hi+|hey+|hello+|hiya|heya|yo)\b/.test(t) && short(t, 4)) return 'hello';
  if (/\b(?:ha(?:ha)+|lol|lmao|hehe)\b/.test(t)) return 'laughing';
  if (/\b(?:love you|ily|you're the best|thank you poga|thanks poga)\b/.test(t)) return 'love';
  if (/\b(?:oh my god|omg|no way|guess what|you won'?t believe)\b/.test(t)) return 'surprised';
  return null;
}

// ---------------------------------------------------------------------------
// Following up on a plan: "how did the exam go?"
// ---------------------------------------------------------------------------
// "Exam" -> "the exam"; "Call mum" stays "call mum" (it's something to do).
const DOING = /^(?:call|finish|buy|submit|study|email|text|book|pay|do|write|clean|go|pick|send|make|get|meet|start|read|apply|prepare|pack|cook|fix|visit|see|ring|reply|hand in|work on|practi[cs]e)\b/i;
function isTask(title: string): boolean {
  return DOING.test(title);
}
export function thePlan(title: string): string {
  const t = title.toLowerCase();
  return isTask(t) || /^(?:my|the|a|an|your)\b/.test(t) ? t : `the ${t}`;
}

export function followUpQuestion(plan: Plan): string {
  if (isTask(plan.title)) {
    const task = plan.title.toLowerCase();
    return pick([`hey, did you get to ${task}?`, `quick check: did you ${task}? no judgement either way.`]);
  }
  const name = thePlan(plan.title);
  return pick([
    `hey! wait, how did ${name} go?`,
    `okay first things first: ${name}. did it happen? how was it?`,
    `i've been waiting all day. how did ${name} go?`,
  ]);
}

export function followUpReply(plan: Plan, text: string, reading: EmotionReading): { line: string; outcome: 'done' | 'missed' | 'unclear' } {
  const t = text.toLowerCase();
  const name = thePlan(plan.title);
  const missed = /\b(?:didn'?t|did not|no(?:pe)?|skipped|missed|couldn'?t|cancel+ed|postponed|bailed|forgot|not yet)\b/.test(t);
  const done = /\b(?:yes|yeah|yep|yup|went|did it|done|finished|smashed|nailed|aced|it was|it went|got through)\b/.test(t);
  const outcome = missed ? 'missed' : done || reading.primary !== 'neutral' ? 'done' : 'unclear';
  const before = EMOTIONS[plan.feelingBefore];
  const now = EMOTIONS[reading.primary];

  if (outcome === 'missed') {
    return { outcome, line: pick([`that's okay, it happens. want to give ${name} another go? just tell me when and i'll note it.`, `no stress. ${name} isn't going anywhere. tell me when you'll try again.`]) };
  }
  if (before.valence < 0 && now.valence > 0) {
    return { outcome, line: `wait, i love this. when you told me about ${name} you were ${before.label}, and now you sound ${now.label}. look at you. i'm so happy for you.` };
  }
  if (before.valence < 0 && now.valence < 0) {
    return { outcome, line: `sounds like ${name} was as rough as you thought. but you still showed up, and that counts for a lot.` };
  }
  if (now.valence > 0) return { outcome, line: pick([`yesss, ${name}: done. that's so good.`, `love that. ${name} went well, and i'm officially proud of you.`]) };
  return { outcome, line: `okay, ${name}: done. tick. how are you feeling now that it's over?` };
}

// The text Poga reads aloud: the reaction, the pattern and the first idea.
export function spokenVersion(response: PogaResponse): string {
  const parts = [response.line];
  if (response.planNote) parts.push(response.planNote);
  if (response.pattern) parts.push(response.pattern);
  if (response.ideas[0]) parts.push(response.ideas[0]);
  return parts.join(' ').replace(/[^\p{L}\p{N}\p{P}\s]/gu, '');
}

// What Poga says before you start talking, depending on the time.
export function greetingFor(now = Date.now(), entryCountToday = 0): string {
  const hour = new Date(now).getHours();
  if (entryCountToday > 0) return 'back again? go on, i’m listening.';
  if (hour < 5) return "can't sleep? talk to me.";
  if (hour < 12) return 'morning. what’s on your mind?';
  if (hour < 17) return 'hey you. how’s the day going?';
  if (hour < 21) return 'hey. how was today, really?';
  return 'night owl. let it all out.';
}

// What Poga says when today's free talks are used up. Your words are still
// saved to the journal, Poga just doesn't do the full thinking reply.
export function outOfTalksLine(): string {
  return pick([
    "got it, it's saved in your journal. that's all my thinking juice for today, so i'll properly catch up with you tomorrow.",
    "saved it for you. i've used up my brain for today, but i'm reading this first thing tomorrow, promise.",
    "noted, it's in your journal. i'm all talked out for today, let's pick this up tomorrow.",
  ]);
}
