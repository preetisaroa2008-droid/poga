// pogaReplies.ts
// This file decides what Poga says back to you.
//
// For now Poga does NOT use real AI. It looks for a few simple words in
// your message and picks a friendly reply. Later we will replace the
// inside of getPogaReply() with a call to a real AI service, and the rest
// of the app will not need to change.

// A "Message" is one chat bubble.
export type Message = {
  id: string; // a unique name for this bubble
  text: string; // what the bubble says
  from: 'user' | 'poga'; // who sent it
  time: number; // when it was sent (milliseconds since 1970)
};

// The first thing Poga says when the app opens.
export const WELCOME_MESSAGE =
  "Hey, I'm Poga! 🌙 Tell me about your day, a plan for tomorrow, or just let it all out. I'm listening.";

// Each rule says: "if the message has one of these words, reply with one of these lines".
type ReplyRule = {
  words: string[];
  replies: string[];
};

const RULES: ReplyRule[] = [
  {
    // Plans → later this is where we will add things to your calendar.
    words: ['tomorrow', 'plan', 'meeting', 'appointment', 'remind', 'schedule'],
    replies: [
      "Ooh, a plan! 📅 Soon I'll be able to pop that into your calendar for you.",
      "Got it. Once my calendar powers are switched on, I'll remember that for you.",
    ],
  },
  {
    // Strong feelings → later this is where we will record emotions.
    words: ['sad', 'angry', 'upset', 'stressed', 'tired', 'hate', 'annoyed', 'anxious', 'cry'],
    replies: [
      "That sounds really hard. 💛 I'm here. Want to tell me more about it?",
      "I hear you. It's okay to feel this way. Keep going, I'm listening.",
    ],
  },
  {
    // Happy feelings.
    words: ['happy', 'great', 'excited', 'good', 'proud', 'love'],
    replies: [
      "Yay, I love that for you! 🎉 What made it so good?",
      "That's amazing! Tell me everything.",
    ],
  },
  {
    // Things you did → later this is where we will track your goals.
    words: ['did', 'finished', 'done', 'completed', 'went'],
    replies: [
      "Nice work! ✅ Soon I'll keep track of these so you can see your progress.",
      "Look at you getting things done! How did it feel?",
    ],
  },
  {
    words: ['hi', 'hello', 'hey'],
    replies: ['Hi hi! 👋 How are you feeling tonight?'],
  },
];

// Used when no rule matches.
const DEFAULT_REPLIES = [
  'Tell me more. 🙂',
  "Mm-hmm, I'm listening.",
  'How did that make you feel?',
  "Thanks for sharing that with me.",
];

// Picks one random item from a list.
function pickRandom(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

// The main function: give it your message, get back Poga's reply.
export function getPogaReply(userText: string): string {
  // Lower-case and split into words, so "Tomorrow!" matches "tomorrow".
  const wordsInMessage = userText.toLowerCase().split(/[^a-z']+/);

  for (const rule of RULES) {
    const matches = rule.words.some((word) => wordsInMessage.includes(word));
    if (matches) {
      return pickRandom(rule.replies);
    }
  }
  return pickRandom(DEFAULT_REPLIES);
}
