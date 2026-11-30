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

Poga's brain runs on your phone by default, and can use Claude if you turn on
the cloud brain (below). Your journal entries are saved only on your phone.

---

## Put Poga on the web (free, about 10 minutes)

Poga runs as a website, so anyone can open a link on their phone. No app
store, no review, no fees. Hands-free voice works best in **Chrome** (Android
and laptops). On iPhone Safari, voice can be patchy, so Poga offers typing
(and the keyboard's own 🎤 button) instead.

**1. Put Poga online with Vercel (free)**
1. Go to **vercel.com** and click **Sign Up** → **Continue with GitHub**.
   Pick the free **Hobby** plan.
2. Click **Add New… → Project**. Find **poga** in the list and click **Import**.
3. Don't change any settings (the file `vercel.json` already tells Vercel what
   to do). Click **Deploy**.
4. Wait about 3 minutes. You'll see confetti and a link like
   `poga-abc123.vercel.app`. That's Poga! Open it on your phone.

From now on, every time something is merged into `main` on GitHub, Vercel
updates the website by itself within a few minutes.

**2. Give the website Poga's AI brain** (after you've done
"Turn on Poga's real AI brain" below)
1. In Vercel, open your poga project → **Settings → Environment Variables**.
2. Add `EXPO_PUBLIC_POGA_URL` and `EXPO_PUBLIC_POGA_KEY`, with the same values
   as in your `.env.local` file. Click **Save** after each.
3. Go to **Deployments**, click the **⋯** next to the top one → **Redeploy**.

**3. Turn on the daily limit, Poga Plus counter and reports in Supabase**
1. In Supabase, open **SQL Editor → New query**.
2. Paste everything from `supabase/migrations/20261130000000_usage_and_plus.sql`
   and click **Run**. You should see "Success. No rows returned".
3. Open **Edge Functions → poga → Code**, paste the new
   `supabase/functions/poga/index.ts`, and click **Deploy** again.

**4. Fill in your contact email in the privacy policy**
Open `docs/privacy-policy.md` on GitHub, click the ✏️ pencil, replace
`YOUR-SUPPORT-EMAIL-HERE` with an email for Poga (a new free Gmail like
`poga.support@gmail.com` is fine), and click **Commit changes**.

**See who wants Poga Plus.** In Supabase, open **SQL Editor** and run:
```sql
select price, count(distinct device_id) as people
from poga_plus_interest group by price order by people desc;
```
`price` is empty for people who only opened the Plus panel.

**How many people used Poga each day:**
```sql
select day, count(*) as people, sum(replies) as replies
from poga_usage group by day order by day desc;
```

**Free plan limits.** Everyone gets **3 talks a day** (a talk is one sitting;
anything within 15 minutes of Poga's last reply counts as the same talk). After
that Poga still saves what you say to your journal, it just doesn't do the full
AI reply until midnight. Crisis messages are never limited. The cloud also caps
each device at 40 replies a day (change it with a Supabase secret
`POGA_DAILY_REPLIES`). The numbers live in `src/logic/usage.ts`.

**Try the website on your Mac first** (optional):
```
npx expo start --web
```
This opens Poga in your browser. Press `Control + C` in Terminal to stop it.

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
Expo Go can't do Poga's hands-free listening (that needs the Poga build, below).
So in Expo Go, tapping the mic opens a text box: tap the **🎤 on your iPhone
keyboard** and talk, then tap the ↑ button. If you don't see a 🎤 on the
keyboard, turn on **Settings → General → Keyboard → Enable Dictation**.

### See it with some history
Go to **Moods** and tap **add a sample two weeks**. You'll see the charts fill
in, and Poga will start noticing patterns when you talk to it. Tap **remove the
sample entries** at the bottom of Moods to clear them.

### Make Poga's voice sound human (free)
Poga uses the best voice your iPhone has. iPhones come with a robotic default,
but you can download much more natural "Premium" voices for free:
**Settings → Accessibility → Spoken Content** (called **Read & Speak** on newer
iOS) **→ Voices → English** → pick one marked **Premium** (for example
"Zoe (Premium)") and tap download. Then close and reopen Poga.

---

## Install the Poga build on your iPhone (hands-free talking)

This puts a real "Poga" app on your phone instead of using Expo Go. Then Poga
works like a voice call: it shows **● Recording** while you talk, knows when
you've paused, answers out loud, then listens again. It's free and you do it
once (then again every 7 days, see the note at the end).

**On your Mac, first time only:**
1. Open the **App Store**, search **Xcode**, install it. It's big, so it can
   take an hour. Open it once, agree to everything, and let it install what it
   asks for (tick **iOS** if it asks which platforms).
2. In Xcode's menu bar: **Xcode → Settings → Accounts → + → Apple ID**, and
   sign in with your normal Apple ID. You'll see a "Personal Team" with your
   name. That's what lets you put apps on your own phone for free.

**On your iPhone, first time only:**
3. Plug the iPhone into the Mac with a cable. Tap **Trust** on the phone.
4. Turn on Developer Mode: **Settings → Privacy & Security → Developer Mode →
   On**. The phone restarts. (If you don't see Developer Mode, do step 5 once
   first, then come back.)

**Build Poga (Terminal, one line at a time):**
5. `cd ~/Desktop/poga`, which goes into your Poga folder.
6. `git pull`, which downloads the newest code.
7. `npm install`, which installs the building blocks.
8. `npx expo run:ios --device`. This builds the real Poga app and installs it
   on your phone. Pick your iPhone from the list with the arrow keys and press
   Enter. The first build takes 5 to 15 minutes; lots of text scrolling is
   normal. If it asks to install CocoaPods, say yes. If it asks for a
   "development team", pick the one with your name.
9. The first time, the phone may say **"Untrusted Developer"**. Go to
   **Settings → General → VPN & Device Management**, tap your Apple ID, tap
   **Trust**. Then open Poga again.
10. Poga asks for the microphone and speech recognition. Tap **Allow**. Then just talk.

**Next times:** run `npx expo start --dev-client --tunnel` in the poga folder,
then open the **Poga** app on your phone (not Expo Go).

**Every 7 days:** free Apple accounts only let your own apps run for 7 days.
When Poga stops opening, plug in and run step 8 again. (A paid Apple Developer
account, US$99/year, removes this limit. Not needed for now.)

---

## Turn on Poga's real AI brain (optional)

Out of the box, Poga's replies come from rules on your phone. To give Poga a
real AI brain (Claude), you set up a tiny free server on Supabase that keeps
your key secret, then tell the app where it is.

**1. Get a Claude API key** (pay-as-you-go, about US$5 minimum credit)
- Go to **console.anthropic.com** and sign up.
- **Settings → Billing**: add US$5 of credit.
- **Settings → API Keys → Create Key**, name it `poga`, and copy it somewhere
  safe. It starts with `sk-ant-`. Never put this key in the app or on GitHub.

**2. Make a free Supabase project**
- Go to **supabase.com**, sign up, click **New project**, name it `poga`,
  choose the Sydney region, and set any database password. Wait about a minute.

**3. Add Poga's brain to Supabase**
- In your project, open **Edge Functions → Deploy a new function → Via Editor**.
- Name it exactly `poga`.
- Delete the example code, and paste everything from the file
  `supabase/functions/poga/index.ts` in this folder. Click **Deploy**.
- Open **Edge Functions → Secrets** (or **Project Settings → Edge Functions**)
  and add a secret named `ANTHROPIC_API_KEY` with your `sk-ant-...` key.

**4. Tell the app where the brain is**
- In Supabase, open **Project Settings → API**. Copy the **Project URL** and
  the **anon public** key.
- In VS Code, in the poga folder, create a new file called `.env.local` with:
  ```
  EXPO_PUBLIC_POGA_URL=https://YOUR-PROJECT.supabase.co/functions/v1/poga
  EXPO_PUBLIC_POGA_KEY=paste-the-anon-public-key-here
  ```
  (Replace `https://YOUR-PROJECT.supabase.co` with your Project URL.)
- Stop Poga in Terminal with `Control + C` and start it again. Done: Poga now
  answers with Claude, and falls back to its on-phone brain if the internet
  is down. `.env.local` is never uploaded to GitHub.

**Which Claude model?** Poga uses **Claude Haiku 5.5** by default, which is very
cheap (US$5 lasts thousands of replies). For even more thoughtful replies, add
a secret `POGA_MODEL` with the value `claude-sonnet-5-5` or `claude-opus-5-5`
(these cost more).

**Optional: ElevenLabs voice.** For the most human voice, make an account at
**elevenlabs.io**, copy your API key from your profile, and add it as a Supabase
secret named `ELEVENLABS_API_KEY`. To pick a different voice, add
`ELEVENLABS_VOICE_ID` with the voice's ID from their Voice Library. The free
plan has a monthly limit; when it runs out Poga goes back to the iPhone voice.

---

## Send Poga to testers (TestFlight)

This builds Poga in the cloud (no Xcode needed) and sends it to Apple's
**TestFlight** app, so strangers can install it from a link. Do the AI brain
section above first, so testers get real replies.

**Accounts you need**

| Account | Cost | What it's for |
| --- | --- | --- |
| Apple Developer Program (developer.apple.com/programs/enroll) | US$99 a year | Lets you put Poga on TestFlight and the App Store. Approval can take 1 to 2 days |
| Expo (you already have this) | free | Builds the app in the cloud. The free plan has a limited number of builds each month |
| Claude API key + Supabase | about US$5 credit, Supabase free | Poga's brain (see the section above) |

**Build and upload (Terminal, in the poga folder, one line at a time):**
1. `npm install -g eas-cli` installs Expo's build tool on your Mac. It ends
   with something like "added 400 packages". If it says "permission denied",
   run `sudo npm install -g eas-cli` and type your Mac password.
2. `eas login`, then sign in with your Expo account.
3. `eas init` links this folder to your Expo account. Say **yes** when it asks
   to create a project. It adds a project id to `app.json`, which is normal.
4. Tell the cloud build where Poga's brain is. These are the same two values as
   your `.env.local`. They're needed because `.env.local` never leaves your Mac:
   ```
   eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_POGA_URL --value "https://YOUR-PROJECT.supabase.co/functions/v1/poga"
   eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_POGA_KEY --value "paste-the-anon-public-key-here"
   ```
   Each one prints "Created a new environment variable".
5. `eas build --platform ios --profile production` builds Poga in Expo's cloud.
   - It asks you to log in to your Apple account. Say **yes**.
   - When it asks whether to let Expo handle certificates and provisioning, say **yes** to each.
   - The build takes about 15 to 30 minutes. You can close Terminal, and the
     link it prints shows the progress. At the end it says "Build finished".
6. `eas submit --platform ios --latest` uploads that build to Apple. The first
   time it offers to create the app in App Store Connect. Say **yes**. When it
   finishes, Apple takes about 10 to 30 minutes to process the build.

**Invite testers:**
7. Go to **appstoreconnect.apple.com → Apps → Poga → TestFlight**.
8. Under **External Testing**, click **+**, name the group `Beta testers`, and add your build.
9. Fill in **Test Information**:
   - What to test, for example: "Talk to Poga at the end of your day for a week."
   - A feedback email.
   - A privacy policy link, if Apple asks for one.
10. Click **Submit for Review**. Apple's beta review usually takes about a day.
11. Once it's approved, turn on **Public Link** and copy it. Only send it to
    people who passed your screener form. Testers install the free **TestFlight**
    app, open your link, and tap **Install**. In TestFlight they can take a
    screenshot to send you feedback.

**New version later:** run steps 5 and 6 again. Testers get the update in TestFlight.

---

## Where things live

| File | What it does |
| --- | --- |
| `App.tsx` | The front door: loads fonts and your journal, switches tabs. |
| `src/screens/TalkScreen.tsx` | Talking to Poga. |
| `src/screens/WelcomeScreen.tsx` | The first-launch hello and 18+ check. |
| `src/screens/PlansScreen.tsx` | Plans and to-dos Poga picked up from what you said. |
| `src/logic/plans.ts` | Finds plans in what you say, and saves them. |
| `src/logic/reminders.ts` | Phone reminders before a plan, and a check-in after. |
| `eas.json` | Settings for cloud builds and TestFlight. |
| `src/screens/JournalScreen.tsx` | The journal timeline and entry details. |
| `src/screens/MoodsScreen.tsx` | Mood charts and Poga's weekly take. |
| `src/components/Poga.tsx` | The animated Poga character and all its faces. |
| `src/logic/emotions.ts` | Works out how you're feeling and what about. |
| `src/logic/pogaVoice.ts` | What Poga says back, including the patterns it spots. |
| `src/logic/safety.ts` | Crisis words and helpline numbers. |
| `src/logic/journal.ts` | Saves your entries on your phone. |
| `src/logic/useVoice.ts` | Live speech to text (Poga build only). |
| `src/logic/pogaSpeaker.ts` | Poga talking out loud (iPhone voice or ElevenLabs). |
| `src/logic/pogaCloud.ts` | Talks to the cloud brain, if it's set up. |
| `supabase/functions/poga/index.ts` | The cloud brain (Claude) and voice (ElevenLabs). Runs on Supabase. |
| `src/theme.ts` | Colours and fonts. |

## Built with
TypeScript, React Native and Expo. Animation with `react-native-reanimated`,
drawing with `react-native-svg`, voice with `expo-speech-recognition` (listening)
and `expo-speech` (Poga talking back).
