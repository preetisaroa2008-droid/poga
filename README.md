# Poga 🌙 — your AI friend

Poga is a friendly phone app you can talk to at night. Right now it has one
feature: a **chat screen**. Poga's replies are simple placeholders for now
(no real AI yet). Real AI, calendar plans, mood tracking and goal tracking
come later.

---

## Run Poga on your phone (step by step, for Mac)

Do each step in order. You only need to do steps 1 to 3 once.

### 1. Install Node.js
*Node.js is the engine that runs the app's code on your computer.*

1. Go to **https://nodejs.org**.
2. Click the big **LTS** download button.
3. Open the downloaded file and click **Continue** until it finishes.

### 2. Install Git
*Git downloads the project's code from GitHub and keeps track of changes.*

1. Open the **Terminal** app (press `⌘ + Space`, type `Terminal`, press Enter).
2. Type this and press Enter:
   ```
   git --version
   ```
3. If a box pops up asking to install "command line developer tools", click
   **Install** and wait. If it prints a version number instead, Git is
   already installed.

### 3. Install Expo Go on your phone
*Expo Go is a phone app that opens your app while you are building it.*

- iPhone: search **Expo Go** in the App Store and install it.
- Android: search **Expo Go** in the Google Play Store and install it.

### 4. Download the Poga code
In Terminal, copy and paste these lines **one at a time**, pressing Enter
after each:

```
cd ~
git clone https://github.com/preetisaroa2008-droid/poga.git
cd poga
npm install
```

- `cd ~` goes to your home folder.
- `git clone …` downloads Poga into a new folder called `poga`.
- `cd poga` goes into that folder.
- `npm install` downloads the building blocks the app needs (takes a minute or two).

> Tip: keep this folder **outside OneDrive**. `npm install` creates thousands
> of small files, and OneDrive will try to sync all of them.

### 5. Start Poga
In the same Terminal window, type:

```
npx expo start
```

A big **QR code** appears in Terminal. Leave this window open.

### 6. Open Poga on your phone
Make sure your phone and computer are on the **same Wi-Fi**.

- iPhone: open the normal **Camera** app, point it at the QR code, and tap
  the banner that appears.
- Android: open **Expo Go** and tap **Scan QR code**.

Poga opens. Say hi! 👋

### Next time
You only need:
```
cd ~/poga
npx expo start
```
Then scan the QR code again. To stop the app, click on Terminal and press
`Control + C`.

### If it doesn't connect
Stop it with `Control + C`, then run:
```
npx expo start --tunnel
```
and scan the new QR code. This works even on tricky Wi-Fi like university
networks.

---

## Open the code in VS Code
1. Open VS Code.
2. Click **File → Open Folder…** and choose the `poga` folder in your home folder.
3. While `npx expo start` is running, any file you save updates on your
   phone within a second or two.

**Try it:** open `src/theme.ts`, change `userBubble: '#7C5CFF'` to
`userBubble: '#FF5C8A'`, and save. Your chat bubbles turn pink!

## Where things live

| File | What it does |
| --- | --- |
| `App.tsx` | The front door. Opens the chat screen. |
| `src/screens/ChatScreen.tsx` | The chat screen: message list and typing box. |
| `src/components/MessageBubble.tsx` | Draws one chat bubble. |
| `src/logic/pogaReplies.ts` | Decides what Poga says back. Real AI will plug in here later. |
| `src/theme.ts` | All the app's colours. |
| `app.json` | The app's name, icon and settings. |

## Built with
- **TypeScript**: JavaScript with extra checks that catch mistakes early.
- **React Native + Expo**: lets one set of code run on both iPhone and Android.
