// journal.ts
// Your journal: every time you talk to Poga, one "entry" is saved here.
// Entries live on your phone only (in AsyncStorage, the phone's small
// built-in storage). Later they can sync to Supabase.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { EmotionId, TopicId } from './emotions';

export type JournalEntry = {
  id: string;
  createdAt: number; // when you said it (milliseconds since 1970)
  text: string; // what you said, word for word
  spoken: boolean; // true if you spoke it, false if you typed it
  primary: EmotionId;
  emotions: { id: EmotionId; score: number }[]; // strongest first
  intensity: number; // 1 to 5
  valence: number; // -2 rough ... +2 great
  topics: TopicId[];
  pogaLine: string; // what Poga said back
  pogaPattern?: string; // the pattern Poga noticed, if any
  pogaIdeas?: string[]; // Poga's suggestions
  crisis?: boolean; // Poga showed helplines for this one
  sample?: boolean; // part of the sample week, not written by you
};

const STORAGE_KEY = 'poga.journal.v1';

type JournalContextValue = {
  entries: JournalEntry[]; // newest first
  loaded: boolean;
  addEntry: (entry: JournalEntry) => void;
  deleteEntry: (id: string) => void;
  addSampleWeek: () => void;
  removeSamples: () => void;
  clearJournal: () => void;
};

const JournalContext = createContext<JournalContextValue | null>(null);

export function JournalProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Load saved entries once, when the app opens.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((json) => {
        if (json) setEntries(JSON.parse(json));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // Save whenever entries change (after the first load).
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries)).catch(() => {});
  }, [entries, loaded]);

  const addEntry = useCallback((entry: JournalEntry) => {
    setEntries((old) => [entry, ...old]);
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((old) => old.filter((e) => e.id !== id));
  }, []);

  const addSampleWeek = useCallback(() => {
    // Imported here so the sample text only loads when needed.
    const { makeSampleEntries } = require('./sampleEntries') as typeof import('./sampleEntries');
    setEntries((old) => [...old.filter((e) => !e.sample), ...makeSampleEntries()].sort((a, b) => b.createdAt - a.createdAt));
  }, []);

  const removeSamples = useCallback(() => {
    setEntries((old) => old.filter((e) => !e.sample));
  }, []);

  const clearJournal = useCallback(() => setEntries([]), []);

  const value = useMemo(
    () => ({ entries, loaded, addEntry, deleteEntry, addSampleWeek, removeSamples, clearJournal }),
    [entries, loaded, addEntry, deleteEntry, addSampleWeek, removeSamples, clearJournal],
  );
  return createElement(JournalContext.Provider, { value }, children);
}

export function useJournal(): JournalContextValue {
  const value = useContext(JournalContext);
  if (!value) throw new Error('useJournal must be used inside JournalProvider');
  return value;
}

export function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
