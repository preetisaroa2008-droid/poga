// usage.ts
// Poga's free daily limit, and the "Poga Plus, coming soon" interest counter.
//
// Free plan: 3 talks a day. A "talk" is one sitting with Poga. Everything you
// say within 15 minutes of Poga's last reply is part of the same talk, so a
// long hands-free vent only uses one. There is also a safety cap of
// MAX_REPLIES_PER_DAY replies, because every reply costs us AI money.
//
// Crisis messages are never blocked: Poga always answers with helplines.
//
// The counter lives on the phone (AsyncStorage). The cloud function keeps its
// own count per phone too, so the limit can't be dodged by clearing the app.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const FREE_TALKS_PER_DAY = 3;
export const MAX_REPLIES_PER_DAY = 40;
const SAME_TALK_MS = 15 * 60 * 1000;

const USAGE_KEY = 'poga.usage.v1';
const DEVICE_KEY = 'poga.device.v1';
const PLUS_KEY = 'poga.plus.v1';

type Usage = { day: string; talks: number; replies: number; lastReplyAt: number };

export type PlusInterest = { tappedAt: number; price?: string } | null;

function dayKey(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const empty = (now: number): Usage => ({ day: dayKey(now), talks: 0, replies: 0, lastReplyAt: 0 });

// A random id for this phone, so the cloud can count talks without knowing who
// you are. It is not linked to your name, email or phone number.
let deviceIdCache: string | null = null;
export async function getDeviceId(): Promise<string> {
  if (deviceIdCache) return deviceIdCache;
  try {
    const saved = await AsyncStorage.getItem(DEVICE_KEY);
    if (saved) return (deviceIdCache = saved);
  } catch {}
  const id = `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  deviceIdCache = id;
  AsyncStorage.setItem(DEVICE_KEY, id).catch(() => {});
  return id;
}

type UsageContextValue = {
  // Talks left today (0 to FREE_TALKS_PER_DAY).
  talksLeft: number;
  // True if you can say something to Poga right now (a new talk, or carrying on the current one).
  canTalk: (now?: number) => boolean;
  // True if the next thing you say carries on a talk that's already counted.
  inTalk: (now?: number) => boolean;
  // Call after Poga replies.
  recordReply: (now?: number) => void;
  // When the next free talk unlocks (local midnight).
  resetsAt: number;
  plus: PlusInterest;
  setPlus: (p: PlusInterest) => void;
  clearAll: () => Promise<void>;
};

const UsageContext = createContext<UsageContextValue | null>(null);

export function UsageProvider({ children }: { children: ReactNode }) {
  const [usage, setUsage] = useState<Usage>(() => empty(Date.now()));
  const [plus, setPlusState] = useState<PlusInterest>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(USAGE_KEY), AsyncStorage.getItem(PLUS_KEY)])
      .then(([u, p]) => {
        if (u) setUsage(JSON.parse(u));
        if (p) setPlusState(JSON.parse(p));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
    getDeviceId();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(USAGE_KEY, JSON.stringify(usage)).catch(() => {});
  }, [usage, loaded]);

  // Yesterday's count doesn't matter today.
  const today = useCallback((now: number) => (usage.day === dayKey(now) ? usage : empty(now)), [usage]);

  const inTalk = useCallback(
    (now = Date.now()) => {
      const u = today(now);
      return u.talks > 0 && now - u.lastReplyAt < SAME_TALK_MS;
    },
    [today],
  );

  const canTalk = useCallback(
    (now = Date.now()) => {
      const u = today(now);
      if (u.replies >= MAX_REPLIES_PER_DAY) return false;
      return inTalk(now) || u.talks < FREE_TALKS_PER_DAY;
    },
    [today, inTalk],
  );

  const recordReply = useCallback((now = Date.now()) => {
    setUsage((old) => {
      const u = old.day === dayKey(now) ? old : empty(now);
      const sameTalk = u.talks > 0 && now - u.lastReplyAt < SAME_TALK_MS;
      return { day: u.day, talks: sameTalk ? u.talks : u.talks + 1, replies: u.replies + 1, lastReplyAt: now };
    });
  }, []);

  const setPlus = useCallback((p: PlusInterest) => {
    setPlusState(p);
    AsyncStorage.setItem(PLUS_KEY, JSON.stringify(p)).catch(() => {});
  }, []);

  const clearAll = useCallback(async () => {
    setUsage(empty(Date.now()));
    setPlusState(null);
    await AsyncStorage.multiRemove([USAGE_KEY, PLUS_KEY]).catch(() => {});
  }, []);

  const now = Date.now();
  const u = today(now);
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);

  const value = useMemo(
    () => ({
      talksLeft: Math.max(0, FREE_TALKS_PER_DAY - u.talks),
      canTalk,
      inTalk,
      recordReply,
      resetsAt: midnight.getTime(),
      plus,
      setPlus,
      clearAll,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [u.talks, canTalk, inTalk, recordReply, plus, setPlus, clearAll, midnight.getTime()],
  );
  return createElement(UsageContext.Provider, { value }, children);
}

export function useUsage(): UsageContextValue {
  const value = useContext(UsageContext);
  if (!value) throw new Error('useUsage must be used inside UsageProvider');
  return value;
}
