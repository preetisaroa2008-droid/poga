// pogaSpeaker.ts
// Makes Poga talk out loud.
//
// Right now it uses the phone's own voices. It picks the most natural one
// the phone has (iPhones have "Enhanced" and "Premium" voices that sound far
// more human than the default). Later, a cloud voice (ElevenLabs) can plug
// in here and the rest of the app won't change.

import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { cloudVoiceSource } from './pogaCloud';

let player: AudioPlayer | null = null;

let chosenVoice: string | null | undefined; // undefined = not looked yet

// Voices that tend to sound warm and natural, best first.
const NICE_NAMES = ['Zoe', 'Ava', 'Serena', 'Karen', 'Samantha', 'Allison', 'Susan', 'Nicky', 'Catherine', 'Kate'];

async function pickVoice(): Promise<string | null> {
  if (chosenVoice !== undefined) return chosenVoice;
  try {
    const voices = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language?.toLowerCase().startsWith('en'));
    let locale = 'en-US';
    try {
      locale = Intl.DateTimeFormat().resolvedOptions().locale || locale;
    } catch {}
    const score = (v: Speech.Voice) => {
      let s = 0;
      if (v.quality === Speech.VoiceQuality.Enhanced) s += 100;
      if (/premium|enhanced|neural/i.test(v.identifier ?? '')) s += 50;
      if (v.language === locale) s += 20;
      const nameRank = NICE_NAMES.findIndex((n) => v.name?.includes(n));
      if (nameRank >= 0) s += 15 - nameRank;
      if (/compact|eloquence|novelty|bells|bubbles|whisper|zarvox|trinoids|albert|bad news|good news|organ|jester|cellos|wobble|boing/i.test(`${v.identifier} ${v.name}`)) s -= 200;
      return s;
    };
    // Browsers load their voices a moment after the page opens: try again later.
    if (!voices.length && Platform.OS === 'web') return null;
    const best = voices.sort((a, b) => score(b) - score(a))[0];
    chosenVoice = best && score(best) > 0 ? best.identifier : null;
  } catch {
    chosenVoice = null;
  }
  return chosenVoice;
}

// Strip emojis and make the text read naturally out loud.
function forSpeech(text: string): string {
  return text
    .replace(/[^\p{L}\p{N}\p{P}\s]/gu, '')
    .replace(/\bi\b/g, 'I')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function speak(text: string, events: { onDone: () => void }) {
  // 1. The ElevenLabs voice, if it's switched on in the cloud.
  const source = cloudVoiceSource(forSpeech(text));
  if (source) {
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      stopSpeaking();
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        events.onDone();
      };
      player = createAudioPlayer(source);
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) done();
      });
      player.play();
      // Safety net in case the "finished" signal never arrives.
      setTimeout(done, Math.min(60000, 4000 + text.length * 90));
      return;
    } catch {
      // fall back to the phone's voice below
    }
  }

  // 2. The phone's (or browser's) own best voice.
  const voice = await pickVoice();
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    events.onDone();
  };
  Speech.speak(forSpeech(text), {
    voice: voice ?? undefined,
    rate: 1.0, // normal speed (it was accidentally half speed before)
    pitch: 1.05,
    onDone: done,
    onStopped: done,
    onError: done,
  });
  // Browsers sometimes forget to say "finished", so don't wait forever.
  if (Platform.OS === 'web') setTimeout(done, Math.min(45000, 3000 + text.length * 85));
}

// iPhone Safari only lets a page talk after you've tapped something.
// Calling this from a tap "unlocks" Poga's voice for the rest of the visit.
let unlocked = false;
export function unlockSpeech() {
  if (unlocked || Platform.OS !== 'web' || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  unlocked = true;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch {}
}

export function stopSpeaking() {
  Speech.stop();
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {}
    player = null;
  }
}
