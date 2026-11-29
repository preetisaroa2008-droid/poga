// useVoice.ts
// Listens to you talk and turns your voice into words, live.
//
// This uses Apple's / Google's speech recognition on the phone itself
// (the expo-speech-recognition package). Expo Go doesn't include that
// part, so inside Expo Go `available` is false and the Talk screen falls
// back to the microphone button on your keyboard. In a proper Poga build
// (see README, "Get the full voice version") it listens hands-free.

import { requireOptionalNativeModule } from 'expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

type SpeechModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

// Only load the speech package if the phone actually has it.
function loadSpeech(): SpeechModule | null {
  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoSpeechRecognition')) return null;
  try {
    const mod = require('expo-speech-recognition') as typeof import('expo-speech-recognition');
    const m = mod.ExpoSpeechRecognitionModule;
    return m && m.isRecognitionAvailable() ? m : null;
  } catch {
    return null;
  }
}

function speechLanguage(): string {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (locale && locale.toLowerCase().startsWith('en')) return locale;
  } catch {}
  return 'en-US';
}

export function useVoice() {
  const speech = useRef<SpeechModule | null>(null);
  const [available, setAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const level = useSharedValue(0); // 0..1 how loud you are, for Poga's pulse
  const finalRef = useRef('');

  useEffect(() => {
    const m = loadSpeech();
    speech.current = m;
    setAvailable(!!m);
    if (!m) return;

    const subs = [
      m.addListener('result', (e) => {
        const text = e.results[0]?.transcript ?? '';
        if (e.isFinal) {
          finalRef.current = (finalRef.current + ' ' + text).trim();
          setFinalText(finalRef.current);
          setInterim('');
        } else {
          setInterim(text);
        }
      }),
      m.addListener('volumechange', (e) => {
        // value goes from about -2 (silent) to 10 (loud)
        level.value = withTiming(Math.max(0, Math.min(1, (e.value + 1) / 9)), { duration: 90 });
      }),
      m.addListener('end', () => {
        setListening(false);
        level.value = withTiming(0, { duration: 200 });
      }),
      m.addListener('error', (e) => {
        if (e.error !== 'aborted' && e.error !== 'no-speech') setError(e.message || e.error);
        setListening(false);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [level]);

  const start = useCallback(async () => {
    const m = speech.current;
    if (!m) return false;
    setError(null);
    const perm = await m.requestPermissionsAsync();
    if (!perm.granted) {
      setError('Poga needs microphone and speech permission. You can turn it on in Settings.');
      return false;
    }
    finalRef.current = '';
    setFinalText('');
    setInterim('');
    m.start({
      lang: speechLanguage(),
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 90 },
      // play Poga's voice through the loud speaker afterwards, not the earpiece
      iosCategory: { category: 'playAndRecord', categoryOptions: ['defaultToSpeaker', 'allowBluetooth'], mode: 'default' },
    });
    setListening(true);
    return true;
  }, []);

  const stop = useCallback(() => {
    speech.current?.stop();
  }, []);

  // Stop straight away and throw away what was heard (used while Poga talks).
  const abort = useCallback(() => {
    speech.current?.abort();
    finalRef.current = '';
    setFinalText('');
    setInterim('');
  }, []);

  // True if you've already said yes to microphone access before.
  const hasPermission = useCallback(async () => {
    const m = speech.current;
    if (!m) return false;
    try {
      return (await m.getPermissionsAsync()).granted;
    } catch {
      return false;
    }
  }, []);

  const reset = useCallback(() => {
    finalRef.current = '';
    setFinalText('');
    setInterim('');
  }, []);

  const transcript = (finalText + ' ' + interim).trim();
  return { available, listening, transcript, error, level, start, stop, abort, reset, hasPermission };
}
