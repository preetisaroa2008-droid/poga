// plans.ts
// Things you mention to Poga that matter later: "I've got an exam tomorrow
// at 9", "I need to finish my assignment". Poga picks them out of what you
// say, keeps them on the Plans page, can remind you, and afterwards asks how
// it went.
//
// Plans live on your phone only (AsyncStorage), like the journal.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { EmotionId } from './emotions';

export type Plan = {
  id: string;
  title: string; // "Exam", "Finish my assignment"
  when: number | null; // when it happens (ms), or null for a to-do with no date
  allDay: boolean; // true if you only said the day, not the time
  createdAt: number;
  feelingBefore: EmotionId; // how you felt when you mentioned it
  status: 'open' | 'done' | 'missed';
  remind: boolean; // you asked Poga to remind you
  notificationIds?: string[];
  followedUp: boolean; // Poga already asked how it went
  feelingAfter?: EmotionId;
};

const STORAGE_KEY = 'poga.plans.v1';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------
// Saving and loading.
// ---------------------------------------------------------------------------
type PlansContextValue = {
  plans: Plan[]; // soonest first
  addPlans: (plans: Plan[]) => void;
  updatePlan: (id: string, change: Partial<Plan>) => void;
  deletePlan: (id: string) => void;
  clearPlans: () => void;
};

const PlansContext = createContext<PlansContextValue | null>(null);

function sortPlans(list: Plan[]): Plan[] {
  return [...list].sort((a, b) => (a.when ?? a.createdAt + DAY) - (b.when ?? b.createdAt + DAY));
}

export function PlansProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setPlans(sortPlans(JSON.parse(raw)));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(plans)).catch(() => {});
  }, [plans, loaded]);

  const addPlans = useCallback((list: Plan[]) => {
    if (list.length) setPlans((old) => sortPlans([...old, ...list]));
  }, []);
  const updatePlan = useCallback((id: string, change: Partial<Plan>) => {
    setPlans((old) => sortPlans(old.map((p) => (p.id === id ? { ...p, ...change } : p))));
  }, []);
  const deletePlan = useCallback((id: string) => {
    setPlans((old) => old.filter((p) => p.id !== id));
  }, []);

  const clearPlans = useCallback(() => setPlans([]), []);

  const value = useMemo(() => ({ plans, addPlans, updatePlan, deletePlan, clearPlans }), [plans, addPlans, updatePlan, deletePlan, clearPlans]);
  return createElement(PlansContext.Provider, { value }, children);
}

export function usePlans(): PlansContextValue {
  const ctx = useContext(PlansContext);
  if (!ctx) throw new Error('usePlans must be used inside PlansProvider');
  return ctx;
}

// ---------------------------------------------------------------------------
// When is it, in words? "today · 3:00pm", "tomorrow", "fri 4 dec · 9:00am"
// ---------------------------------------------------------------------------
export function startOfDayMs(time: number): number {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function whenLabel(plan: Pick<Plan, 'when' | 'allDay'>, now = Date.now()): string {
  if (plan.when === null) return 'no date';
  const days = Math.round((startOfDayMs(plan.when) - startOfDayMs(now)) / DAY);
  const day =
    days === 0
      ? 'today'
      : days === 1
        ? 'tomorrow'
        : days === -1
          ? 'yesterday'
          : new Date(plan.when).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase();
  if (plan.allDay) return day;
  const time = new Date(plan.when).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase();
  return `${day} · ${time}`;
}

// The moment after which Poga asks "how did it go?".
export function followUpTime(plan: Plan): number {
  if (plan.when === null) return plan.createdAt + DAY; // a to-do: check in the next day
  if (plan.allDay) return startOfDayMs(plan.when) + 17 * HOUR; // 5pm that day
  return plan.when + HOUR; // an hour after it starts
}

// The plan Poga should ask about now, if any.
export function planToFollowUp(plans: Plan[], now = Date.now()): Plan | null {
  return plans.find((p) => p.status === 'open' && !p.followedUp && followUpTime(p) <= now && now - followUpTime(p) < 4 * DAY) ?? null;
}

// ---------------------------------------------------------------------------
// Picking plans out of what you said (the on-phone version; the cloud brain
// does this better when it's switched on).
// ---------------------------------------------------------------------------
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Phrases that mean "this is something I have to do or go to".
const HAVE = /\b(?:i(?:'ve| have)? got|i have|i've|ive got|there'?s|my)\s+(?!to\b)/i;
const MUST = /\b(?:i (?:need|have|got) to|i've got to|i gotta|i must|i should(?: really)?|i'?m (?:going|gonna) to|i'?m gonna|i want to|remind me to)\s+/i;

const DATE_WORDS =
  /\b(?:today|tonight|this (?:morning|afternoon|evening|arvo)|tomorrow(?: (?:morning|afternoon|night|arvo))?|tmrw|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|next week|this weekend|on the weekend)\b/gi;
const TIME_WORDS = /\b(?:at|by|from|around)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?(?=\s|$|[,.!?])|\b(?:at|by)\s+(?:noon|midday|midnight)\b/gi;

const NOT_PLANS = /^(?:sleep|rest|relax|chill|breathe|cry|vent|talk|go to bed|calm down|eat|be|feel|stop|get some sleep)\b/i;

function cleanTitle(raw: string): string | null {
  let t = raw
    .replace(DATE_WORDS, ' ')
    .replace(TIME_WORDS, ' ')
    .split(/\s+(?:and|but|so|which|because|cause|cos|that i'?m|and i'?m|i'?m)\s+|\s*[,(—–-]\s+/i)[0]
    .replace(/^(?:a|an|the|my|this|that|to)\s+/i, '')
    .replace(/[,.!?;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+(?:by|on|at|for|in|from|around|until|before)$/i, '')
    .trim();
  if (t.length < 3 || t.split(' ').length > 8 || NOT_PLANS.test(t)) return null;
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 50 ? t.slice(0, 50) + '…' : t;
}

function parseWhen(sentence: string, now: number): { when: number | null; allDay: boolean } {
  const s = sentence.toLowerCase();
  let day: number | null = null; // start of the day it happens
  let defaultHour: number | null = null;
  const today = startOfDayMs(now);

  if (/\b(tomorrow|tmrw)\b/.test(s)) day = today + DAY;
  else if (/\btonight\b/.test(s)) {
    day = today;
    defaultHour = 19;
  } else if (/\btoday|this (morning|afternoon|evening|arvo)\b/.test(s)) day = today;
  else if (/\bnext week\b/.test(s)) day = today + 7 * DAY;
  else if (/\b(this weekend|on the weekend)\b/.test(s)) {
    const dow = new Date(now).getDay();
    day = today + ((6 - dow + 7) % 7) * DAY;
  } else {
    const m = s.match(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/);
    if (m) {
      const target = WEEKDAYS.findIndex((w) => w.startsWith(m[1]));
      const dow = new Date(now).getDay();
      let diff = (target - dow + 7) % 7;
      if (/\bnext\s+\w+day\b/.test(s) && diff === 0) diff = 7;
      day = today + diff * DAY;
    }
  }
  if (/\btomorrow morning|this morning\b/.test(s)) defaultHour = 9;
  if (/\b(afternoon|arvo)\b/.test(s)) defaultHour = 14;
  if (/\btomorrow night|evening\b/.test(s)) defaultHour = 19;

  // A time: "at 9", "9am", "3:30pm", "at noon".
  let hour: number | null = null;
  let minute = 0;
  if (/\b(noon|midday)\b/.test(s)) hour = 12;
  const t = s.match(/\b(?:at|by|from|around)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?|\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/);
  if (t) {
    const h = parseInt(t[1] ?? t[4], 10);
    const mins = parseInt(t[2] ?? t[5] ?? '0', 10);
    const ap = (t[3] ?? t[6] ?? '').replace(/\./g, '');
    if (h >= 0 && h <= 23 && mins < 60) {
      hour = h % 12;
      if (ap === 'pm') hour += 12;
      else if (!ap && h >= 1 && h <= 7) hour += 12; // "at 3" almost always means 3pm
      else if (!ap && h === 12) hour = 12;
      if (h > 12) hour = h;
      minute = mins;
    }
  }
  if (hour === null && defaultHour !== null) hour = defaultHour;

  if (day === null && hour === null) return { when: null, allDay: false };
  if (day === null) {
    // a time with no day: today if it's still ahead, otherwise tomorrow
    const todayAt = today + (hour as number) * HOUR + minute * 60000;
    return { when: todayAt > now ? todayAt : todayAt + DAY, allDay: false };
  }
  if (hour === null) return { when: day + 9 * HOUR, allDay: true };
  return { when: day + hour * HOUR + minute * 60000, allDay: false };
}

export type FoundPlan = { title: string; when: number | null; allDay: boolean };

export function findPlans(text: string, now = Date.now()): FoundPlan[] {
  const found: FoundPlan[] = [];
  const sentences = text.split(/(?<=[.!?\n])\s+|\s*;\s*|,\s+(?=(?:and\s+)?(?:i|i've|ive|i'm|im|my|there)\b)|\s+(?:and|but|so|plus)\s+(?=(?:i|i've|ive|i'm|im|there)\b)/i);
  for (const sentence of sentences) {
    const hasDate = new RegExp(DATE_WORDS.source, 'i').test(sentence) || /\b\d{1,2}(:\d{2})?\s*(am|pm)\b|\bat \d{1,2}\b/i.test(sentence);
    const must = sentence.match(MUST);
    const have = sentence.match(HAVE);
    let rest: string | null = null;
    if (must) rest = sentence.slice((must.index ?? 0) + must[0].length);
    else if (have && hasDate) {
      rest = sentence.slice((have.index ?? 0) + have[0].length);
      // "my exam is tomorrow" is a plan; "my boss yelled at me today" isn't.
      if (/^my\b/i.test(have[0]) && !/^\s*(?:\w+\s+){0,3}?(?:is|are)\b/i.test(rest)) rest = null;
    }
    if (!rest) continue;
    // "my exam is tomorrow" -> "exam"
    rest = rest.replace(/\s+(?:is|are|was)\s+(?:on\s+)?(?=today|tonight|tomorrow|tmrw|on|this|next|at|\w+day)/i, ' ');
    const title = cleanTitle(rest);
    if (!title) continue;
    if (found.some((f) => f.title.toLowerCase() === title.toLowerCase())) continue;
    found.push({ title, ...parseWhen(sentence, now) });
  }
  return found.slice(0, 3);
}

// Turn the cloud brain's "2026-12-01" + "09:00" into a time on this phone.
export function fromDateAndTime(date: string, time: string): { when: number | null; allDay: boolean } {
  const d = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!d) return { when: null, allDay: false };
  const t = time.match(/^(\d{1,2}):(\d{2})$/);
  const at = new Date(+d[1], +d[2] - 1, +d[3], t ? +t[1] : 9, t ? +t[2] : 0);
  return isNaN(at.getTime()) ? { when: null, allDay: false } : { when: at.getTime(), allDay: !t };
}
