# Poga 🌙 your AI friend

Poga isn't a chatbot. It's a little glowing friend you **talk to** at the end
of the day. It listens, its face changes with what you're saying, it answers
out loud like a friend would, and it quietly keeps everything as a journal so
you can look back at how you've been feeling.

## What's in the app

| Tab | What it does |
| --- | --- |
| **Talk** | Tap the mic and just talk (or tap **type** if you can't talk out loud). Poga's face reacts live, then it answers: an honest reaction, a pattern it noticed in your past entries ("you get drained around midday a lot"), and a few real options. Everything is saved to your journal. |
| **Journal** | Every entry, grouped by day, with the feelings Poga picked up, the topics, and what Poga said. Tap one to read it in full or delete it. |
| **Moods** | Your week as coloured orbs, a 2-week mood line, what you felt most, what's been on your mind, and Poga's take on your week. |

**Safety:** a line at the bottom of the Talk screen always says Poga is an AI
and can get things wrong, with a link to real helplines. If you say something
that sounds like you might hurt yourself, Poga stops joking around, says so,
and opens the helplines straight away (tap to call).

Poga's brain runs on your phone for now (no internet, no AI service yet). Your
entries are saved only on your phone.

---

## Try it on your iPhone

You've already done the setup once, so it's just this. Open **Terminal** and
run these one at a time:

```
cd ~/Desktop/poga
```
Goes into your Poga folder.

```
git pull
```
Downloads the newest Poga code from GitHub. You should see a list of changed files.

```
npm install
```
Downloads the new building blocks Poga needs (animation, voice, fonts). Takes a
minute. Warnings in yellow are normal; red `ERR!` is not.

```
npx expo start --tunnel
```
Starts Poga. When the QR code appears, scan it with your iPhone **Camera** and
open it in Expo Go.

### Talking in Expo Go
Expo Go can't do Poga's hands-free listening (that needs the full build, below).
So in Expo Go, tapping the mic opens a text box: tap the **🎤 on your iPhone
keyboard** and talk, then tap the ↑ button. Poga reacts the same way.

### See it with some history
Go to **Moods** and tap **add a sample two weeks**. You'll see the charts fill
in, and Poga will start noticing patterns when you talk to it. Tap **remove the
sample entries** at the bottom of Moods to clear them.

---

## Get the full voice version (later)

Hands-free listening, where Poga hears you live and reacts while you talk, uses
your iPhone's built-in speech recognition. That needs a real build of the app
instead of Expo Go. The free way on a Mac:

1. Install **Xcode** from the Mac App Store (big download).
2. Plug your iPhone into the Mac with a cable.
3. In Terminal, inside the poga folder, run `npx expo run:ios --device` and pick your iPhone.
4. The first time, Xcode asks you to sign in with your Apple ID. Then on the
   iPhone go to **Settings → General → VPN & Device Management** and trust your
   Apple ID.

---

## Where things live

| File | What it does |
| --- | --- |
| `App.tsx` | The front door: loads fonts and your journal, switches tabs. |
| `src/screens/TalkScreen.tsx` | Talking to Poga. |
| `src/screens/JournalScreen.tsx` | The journal timeline and entry details. |
| `src/screens/MoodsScreen.tsx` | Mood charts and Poga's weekly take. |
| `src/components/Poga.tsx` | The animated Poga character and all its faces. |
| `src/logic/emotions.ts` | Works out how you're feeling and what about. |
| `src/logic/pogaVoice.ts` | What Poga says back, including the patterns it spots. |
| `src/logic/safety.ts` | Crisis words and helpline numbers. |
| `src/logic/journal.ts` | Saves your entries on your phone. |
| `src/logic/useVoice.ts` | Live speech to text (full build only). |
| `src/theme.ts` | Colours and fonts. |

## Built with
TypeScript, React Native and Expo. Animation with `react-native-reanimated`,
drawing with `react-native-svg`, voice with `expo-speech-recognition` (listening)
and `expo-speech` (Poga talking back).
