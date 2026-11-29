// pogaCloud.ts
// Talks to Poga's cloud brain (the Supabase function in supabase/functions/poga).
//
// It is switched on by two lines in a file called `.env` in the poga folder:
//   EXPO_PUBLIC_POGA_URL=https://<your-project>.supabase.co/functions/v1/poga
//   EXPO_PUBLIC_POGA_KEY=<your Supabase "anon public" key>
// If they're missing, or the internet is down, Poga uses its on-phone brain.

import { EMOTIONS, TOPIC_LABELS } from './emotions';
import { JournalEntry } from './journal';
import { Plan, whenLabel } from './plans';
import { PogaFace, PogaResponse } from './pogaVoice';

const URL_ = process.env.EXPO_PUBLIC_POGA_URL;
const KEY = process.env.EXPO_PUBLIC_POGA_KEY;

export const cloudEnabled = !!(URL_ && KEY);

let cloudVoice = false; // the cloud says whether ElevenLabs is switched on

function authHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${KEY}`, apikey: KEY ?? '' };
}

function describeTime(time: number): string {
  return new Date(time).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function isoDate(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type CloudPlan = { title: string; date: string; time: string };
export type CloudReply = PogaResponse & { cloudPlans: CloudPlan[] };

const FACES: PogaFace[] = ['hello', 'laughing', 'love', 'surprised'];

// Ask the cloud brain. Returns null if it isn't set up or doesn't answer in time.
export async function askCloud(
  text: string,
  history: JournalEntry[],
  plans: Plan[],
  followUp: Plan | null,
  now = Date.now(),
): Promise<CloudReply | null> {
  if (!cloudEnabled) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(URL_!, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text,
        now: describeTime(now),
        today: isoDate(now),
        history: history.slice(0, 25).map((e) => ({
          when: describeTime(e.createdAt),
          said: e.text,
          feelings: e.emotions.filter((x) => x.id !== 'neutral').map((x) => EMOTIONS[x.id].label),
          topics: e.topics.map((t) => TOPIC_LABELS[t]),
          poga: e.pogaLine,
        })),
        plans: plans
          .filter((p) => p.status === 'open')
          .slice(0, 15)
          .map((p) => ({ title: p.title, when: whenLabel(p, now), feeling_when_mentioned: EMOTIONS[p.feelingBefore].label })),
        follow_up: followUp
          ? { title: followUp.title, when: whenLabel(followUp, now), feeling_before: EMOTIONS[followUp.feelingBefore].label }
          : null,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.line !== 'string') return null;
    cloudVoice = !!data.voice;
    return {
      line: data.line,
      pattern: data.pattern || undefined,
      ideas: Array.isArray(data.ideas) ? data.ideas.slice(0, 3) : [],
      crisis: !!data.crisis,
      isNewFriend: history.length < 3,
      face: FACES.includes(data.face) ? data.face : undefined,
      smallTalk: !!data.small_talk,
      followUp:
        followUp && ['done', 'missed', 'unclear'].includes(data.follow_up_outcome)
          ? { planId: followUp.id, outcome: data.follow_up_outcome }
          : undefined,
      cloudPlans: Array.isArray(data.plans)
        ? data.plans.filter((p: CloudPlan) => p && typeof p.title === 'string' && p.title.trim()).slice(0, 3)
        : [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Where to stream Poga's ElevenLabs voice from, if it's switched on.
export function cloudVoiceSource(text: string): { uri: string; headers: Record<string, string> } | null {
  if (!cloudEnabled || !cloudVoice) return null;
  return { uri: `${URL_}?speak=${encodeURIComponent(text.slice(0, 900))}`, headers: authHeaders() };
}
