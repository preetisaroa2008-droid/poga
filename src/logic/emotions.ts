// emotions.ts
// Reads what you wrote and works out how you are feeling, and what about.
//
// It works on your phone with no internet: it looks for feeling words
// ("exhausted", "so annoyed", "can't stop smiling"), notices words like
// "not" or "really" that change their meaning, and adds up a score for
// each emotion. Later a real AI can replace detectEmotions() and the rest
// of the app will keep working.

export type EmotionId =
  | 'happy'
  | 'excited'
  | 'grateful'
  | 'calm'
  | 'tired'
  | 'sad'
  | 'lonely'
  | 'anxious'
  | 'angry'
  | 'neutral';

export type EmotionInfo = {
  id: EmotionId;
  label: string; // the word shown on screen
  color: string; // Poga turns this colour
  valence: number; // how good (+2) or rough (-2) this feeling is
};

export const EMOTIONS: Record<EmotionId, EmotionInfo> = {
  happy: { id: 'happy', label: 'happy', color: '#FFD36E', valence: 2 },
  excited: { id: 'excited', label: 'hyped', color: '#FF9F68', valence: 2 },
  grateful: { id: 'grateful', label: 'grateful', color: '#FF94BA', valence: 2 },
  calm: { id: 'calm', label: 'calm', color: '#7FE3C6', valence: 1 },
  tired: { id: 'tired', label: 'drained', color: '#9DA7FF', valence: -1 },
  sad: { id: 'sad', label: 'sad', color: '#6FA9FF', valence: -2 },
  lonely: { id: 'lonely', label: 'lonely', color: '#8DC1E8', valence: -2 },
  anxious: { id: 'anxious', label: 'anxious', color: '#C69CFF', valence: -1.5 },
  angry: { id: 'angry', label: 'fed up', color: '#FF6F7D', valence: -2 },
  neutral: { id: 'neutral', label: 'just a day', color: '#CBC4E4', valence: 0 },
};

export type TopicId =
  | 'work'
  | 'study'
  | 'friends'
  | 'family'
  | 'love'
  | 'sleep'
  | 'health'
  | 'money'
  | 'food';

export const TOPIC_LABELS: Record<TopicId, string> = {
  work: 'work',
  study: 'uni & study',
  friends: 'friends',
  family: 'family',
  love: 'love life',
  sleep: 'sleep',
  health: 'body & health',
  money: 'money',
  food: 'food',
};

export type EmotionReading = {
  scores: Partial<Record<EmotionId, number>>; // 0 to 1 for each emotion found
  top: EmotionId[]; // strongest first, up to 3
  primary: EmotionId; // the strongest one ('neutral' if nothing stood out)
  intensity: number; // 1 (mild) to 5 (very strong)
  valence: number; // -2 (rough day) to +2 (great day)
  topics: TopicId[];
};

// ---------------------------------------------------------------------------
// The word lists. Each entry is [start of a word, emotion, weight].
// "exhaust" matches "exhausted", "exhausting" and "exhaustion".
// ---------------------------------------------------------------------------
type Cue = [string, EmotionId, number];

const WORD_CUES: Cue[] = [
  // tired
  ['tired', 'tired', 1], ['exhaust', 'tired', 1.4], ['drain', 'tired', 1.2],
  ['sleepy', 'tired', 1], ['knackered', 'tired', 1.4], ['wiped', 'tired', 1.2],
  ['fatigue', 'tired', 1.2], ['burnt', 'tired', 1.2], ['burnout', 'tired', 1.5],
  ['dead', 'tired', 0.6], ['zombie', 'tired', 1], ['yawn', 'tired', 0.8],
  ['shattered', 'tired', 1.2], ['sluggish', 'tired', 1], ['lazy', 'tired', 0.6],
  ['unmotivated', 'tired', 1], ['groggy', 'tired', 1], ['worn', 'tired', 0.8],
  // sad
  ['sad', 'sad', 1.2], ['cry', 'sad', 1.3], ['cried', 'sad', 1.3], ['tears', 'sad', 1.2],
  ['upset', 'sad', 1], ['hurt', 'sad', 1], ['depress', 'sad', 1.5], ['miserable', 'sad', 1.4],
  ['heartbr', 'sad', 1.6], ['down', 'sad', 0.5], ['awful', 'sad', 0.9], ['terrible', 'sad', 0.9],
  ['horrible', 'sad', 0.9], ['bad', 'sad', 0.5], ['worst', 'sad', 1], ['disappoint', 'sad', 1.1],
  ['gutted', 'sad', 1.2], ['low', 'sad', 0.5], ['empty', 'sad', 1], ['numb', 'sad', 1],
  ['failed', 'sad', 0.9], ['fail', 'sad', 0.7], ['rejected', 'sad', 1.1], ['lost', 'sad', 0.6],
  ['hopeless', 'sad', 1.5], ['sucks', 'sad', 0.7], ['sucked', 'sad', 0.7], ['rough', 'sad', 0.7],
  // lonely
  ['lonely', 'lonely', 1.5], ['alone', 'lonely', 1.1], ['isolat', 'lonely', 1.3],
  ['ignored', 'lonely', 1.1], ['invisible', 'lonely', 1.1], ['nobody', 'lonely', 0.8],
  ['miss', 'lonely', 0.8], ['missing', 'lonely', 0.7], ['homesick', 'lonely', 1.3],
  // anxious
  ['anxious', 'anxious', 1.4], ['anxiety', 'anxious', 1.4], ['stress', 'anxious', 1.2],
  ['worr', 'anxious', 1.2], ['nervous', 'anxious', 1.2], ['panic', 'anxious', 1.5],
  ['overwhelm', 'anxious', 1.4], ['scared', 'anxious', 1.1], ['afraid', 'anxious', 1.1],
  ['overthink', 'anxious', 1.3], ['pressure', 'anxious', 1], ['deadline', 'anxious', 0.6],
  ['freak', 'anxious', 1.1], ['tense', 'anxious', 1], ['uneasy', 'anxious', 1],
  ['dread', 'anxious', 1.3], ['behind', 'anxious', 0.5], ['spiral', 'anxious', 1.2],
  // angry
  ['angry', 'angry', 1.4], ['mad', 'angry', 1.1], ['annoy', 'angry', 1.1], ['furious', 'angry', 1.6],
  ['pissed', 'angry', 1.4], ['irritat', 'angry', 1.1], ['frustrat', 'angry', 1.2],
  ['hate', 'angry', 1.1], ['rage', 'angry', 1.5], ['livid', 'angry', 1.6], ['unfair', 'angry', 1],
  ['ridiculous', 'angry', 0.9], ['rude', 'angry', 1], ['sick of', 'angry', 1], ['fuming', 'angry', 1.5],
  ['seething', 'angry', 1.5], ['disrespect', 'angry', 1.2], ['jealous', 'angry', 0.8],
  // happy
  ['happy', 'happy', 1.2], ['good', 'happy', 0.6], ['great', 'happy', 1], ['nice', 'happy', 0.6],
  ['fun', 'happy', 0.9], ['laugh', 'happy', 1], ['smil', 'happy', 1], ['joy', 'happy', 1.2],
  ['awesome', 'happy', 1.1], ['amazing', 'happy', 1.2], ['best', 'happy', 0.8], ['proud', 'happy', 1.2],
  ['yay', 'happy', 1], ['glad', 'happy', 1], ['enjoy', 'happy', 0.9], ['lovely', 'happy', 1],
  ['win', 'happy', 0.8], ['won', 'happy', 0.9], ['nailed', 'happy', 1.1], ['finally', 'happy', 0.5],
  ['cute', 'happy', 0.7], ['slay', 'happy', 1], ['perfect', 'happy', 1],
  ['productive', 'happy', 1.1], ['accomplish', 'happy', 1.1], ['progress', 'happy', 0.7],
  // excited
  ['excit', 'excited', 1.4], ['hyped', 'excited', 1.4], ['cant wait', 'excited', 1.4],
  ['pumped', 'excited', 1.3], ['thrilled', 'excited', 1.4], ['omg', 'excited', 0.9],
  ['stoked', 'excited', 1.3], ['insane', 'excited', 0.7], ['buzzing', 'excited', 1.2],
  // grateful
  ['grateful', 'grateful', 1.5], ['thankful', 'grateful', 1.4], ['thank', 'grateful', 0.8],
  ['appreciat', 'grateful', 1.1], ['love', 'grateful', 0.9], ['lucky', 'grateful', 1.1],
  ['blessed', 'grateful', 1.3], ['kind', 'grateful', 0.6], ['sweet', 'grateful', 0.7],
  ['hug', 'grateful', 0.8],
  // calm
  ['calm', 'calm', 1.3], ['relax', 'calm', 1.2], ['peace', 'calm', 1.3], ['chill', 'calm', 1],
  ['cozy', 'calm', 1.1], ['cosy', 'calm', 1.1], ['content', 'calm', 1.1], ['rest', 'calm', 0.7],
  ['quiet', 'calm', 0.6], ['slow', 'calm', 0.5], ['okay', 'calm', 0.3], ['fine', 'calm', 0.3],
  ['better', 'calm', 0.6], ['relief', 'calm', 1.1], ['relieved', 'calm', 1.2],
];

// Phrases are checked on the whole sentence.
const PHRASE_CUES: Cue[] = [
  ['no energy', 'tired', 1.4], ['cant sleep', 'anxious', 1], ['couldnt sleep', 'tired', 1],
  ['so done', 'angry', 1], ['over it', 'angry', 1], ['fed up', 'angry', 1.4],
  ['had enough', 'angry', 1.2], ['on edge', 'anxious', 1.2], ['left out', 'lonely', 1.4],
  ['no one', 'lonely', 0.9], ['by myself', 'lonely', 0.8], ['feel like crying', 'sad', 1.5],
  ['falling apart', 'sad', 1.4], ['so much to do', 'anxious', 1.2], ['too much', 'anxious', 0.8],
  ['what if', 'anxious', 0.7], ['best day', 'happy', 1.5], ['good day', 'happy', 1.2],
  ['bad day', 'sad', 1.2], ['long day', 'tired', 1], ['cant wait', 'excited', 1.4],
  ['so lucky', 'grateful', 1.2], ['made my day', 'grateful', 1.3], ['feel better', 'calm', 1],
  ['need a nap', 'tired', 1.2], ['need sleep', 'tired', 1.2], ['running on', 'tired', 0.8],
  ['pissed off', 'angry', 1.2], ['got so much done', 'happy', 1.2], ['got a lot done', 'happy', 1.2], ['gave up', 'sad', 1], ['give up', 'sad', 1],
];

const EMOJI_CUES: [string, EmotionId, number][] = [
  ['😭', 'sad', 1.2], ['😢', 'sad', 1.3], ['🥲', 'sad', 0.8], ['💔', 'sad', 1.5], ['😞', 'sad', 1.2],
  ['😡', 'angry', 1.5], ['🤬', 'angry', 1.6], ['😤', 'angry', 1.2], ['🙄', 'angry', 0.8],
  ['😴', 'tired', 1.3], ['🥱', 'tired', 1.3], ['😪', 'tired', 1.1],
  ['😰', 'anxious', 1.3], ['😬', 'anxious', 0.9], ['😟', 'anxious', 1.1],
  ['😂', 'happy', 1], ['😊', 'happy', 1.1], ['😄', 'happy', 1.2], ['🥳', 'excited', 1.5],
  ['🎉', 'excited', 1.3], ['❤️', 'grateful', 1.1], ['🥰', 'grateful', 1.3], ['🙏', 'grateful', 1.1],
  ['😌', 'calm', 1.2], ['✨', 'happy', 0.6],
];

const NEGATIONS = ['not', 'no', 'never', 'isnt', 'wasnt', 'dont', 'didnt', 'arent', 'werent', 'aint', 'cant', 'couldnt', 'wont', 'hardly', 'barely'];
const BOOSTERS = ['so', 'really', 'very', 'super', 'extremely', 'literally', 'completely', 'totally', 'actually', 'too', 'insanely', 'incredibly', 'absolutely', 'sooo', 'soooo'];

const TOPIC_CUES: Record<TopicId, string[]> = {
  work: ['work', 'job', 'boss', 'shift', 'office', 'manager', 'coworker', 'colleague', 'client', 'meeting', 'interview', 'career', 'promotion', 'internship', 'intern'],
  study: ['uni', 'class', 'lecture', 'exam', 'assignment', 'essay', 'study', 'studying', 'tutor', 'professor', 'prof', 'test', 'grade', 'homework', 'school', 'college', 'semester', 'quiz', 'lab'],
  friends: ['friend', 'friends', 'mate', 'mates', 'bestie', 'bff', 'group chat', 'squad', 'party'],
  family: ['mum', 'mom', 'dad', 'mother', 'father', 'sister', 'brother', 'family', 'parents', 'nan', 'grandma', 'grandpa', 'aunt', 'uncle', 'cousin', 'sibling'],
  love: ['boyfriend', 'girlfriend', 'partner', 'crush', 'date', 'dating', 'ex', 'bf', 'gf', 'situationship', 'relationship', 'husband', 'wife', 'texted', 'tinder', 'hinge'],
  sleep: ['sleep', 'slept', 'insomnia', 'nap', 'bed', 'awake', 'night', 'tonight', 'dream'],
  health: ['sick', 'gym', 'workout', 'headache', 'period', 'doctor', 'run', 'ran', 'pain', 'ill', 'cold', 'flu', 'body', 'walk', 'yoga'],
  money: ['money', 'rent', 'broke', 'pay', 'paid', 'bills', 'spent', 'expensive', 'debt', 'salary', 'savings'],
  food: ['food', 'ate', 'eat', 'eating', 'dinner', 'lunch', 'breakfast', 'coffee', 'cook', 'cooked', 'snack', 'pizza'],
};

// Turns text into plain lower-case words: "I'm SO tired!!" -> ["im", "so", "tired"].
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z]+/)
    .filter(Boolean);
}

export function detectEmotions(text: string): EmotionReading {
  const raw: Partial<Record<EmotionId, number>> = {};
  const add = (id: EmotionId, amount: number) => {
    raw[id] = (raw[id] ?? 0) + amount;
  };

  const words = toWords(text);
  const joined = ' ' + words.join(' ') + ' ';

  // 1. Single words, with "not" / "really" checks just before them.
  words.forEach((word, i) => {
    for (const [stem, emotion, weight] of WORD_CUES) {
      if (stem.includes(' ')) continue;
      // Short stems must match the whole word ("mad" should not match "made").
      const hit = stem.length <= 4 ? word === stem || word === stem + 's' : word.startsWith(stem);
      if (!hit) continue;

      const before = words.slice(Math.max(0, i - 3), i);
      const negated = before.some((w) => NEGATIONS.includes(w));
      const boosted = before.some((w) => BOOSTERS.includes(w));
      let amount = weight * (boosted ? 1.5 : 1);

      if (negated) {
        // "not happy" is a little sad; "not tired" just cancels out.
        if (EMOTIONS[emotion].valence > 0) add('sad', amount * 0.5);
        continue;
      }
      add(emotion, amount);
      break; // one emotion per word is enough
    }
  });

  // 2. Phrases like "fed up" or "no energy".
  for (const [phrase, emotion, weight] of [...PHRASE_CUES, ...WORD_CUES.filter((c) => c[0].includes(' '))]) {
    if (joined.includes(' ' + phrase + ' ')) add(emotion, weight);
  }

  // 3. Emojis.
  for (const [emoji, emotion, weight] of EMOJI_CUES) {
    const count = text.split(emoji).length - 1;
    if (count > 0) add(emotion, weight * Math.min(count, 3));
  }

  // 4. Shouting and !!! make strong feelings stronger.
  const exclaims = (text.match(/!/g) ?? []).length;
  const capsWords = text.split(/\s+/).filter((w) => w.length >= 3 && /^[A-Z!?]+$/.test(w)).length;
  const loudness = 1 + Math.min(exclaims, 5) * 0.08 + Math.min(capsWords, 4) * 0.12;

  // 5. Turn raw points into 0..1 scores.
  const entries = (Object.entries(raw) as [EmotionId, number][])
    .map(([id, v]) => [id, v * loudness] as [EmotionId, number])
    .sort((a, b) => b[1] - a[1]);

  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  const scores: Partial<Record<EmotionId, number>> = {};
  entries.forEach(([id, v]) => (scores[id] = total > 0 ? v / total : 0));

  const strongest = entries[0]?.[1] ?? 0;
  const top = entries
    .filter(([, v]) => v >= Math.max(0.55, strongest * 0.4))
    .slice(0, 3)
    .map(([id]) => id);

  const primary: EmotionId = top[0] ?? 'neutral';
  const intensity = top.length === 0 ? 1 : Math.max(1, Math.min(5, Math.round(1 + strongest * 1.1)));
  const valence =
    total > 0
      ? entries.reduce((sum, [id, v]) => sum + EMOTIONS[id].valence * v, 0) / total
      : 0;

  return {
    scores,
    top: top.length ? top : ['neutral'],
    primary,
    intensity,
    valence: Math.round(valence * 100) / 100,
    topics: detectTopics(words, joined),
  };
}

function detectTopics(words: string[], joined: string): TopicId[] {
  const found: [TopicId, number][] = [];
  (Object.keys(TOPIC_CUES) as TopicId[]).forEach((topic) => {
    let hits = 0;
    for (const cue of TOPIC_CUES[topic]) {
      if (cue.includes(' ')) {
        if (joined.includes(' ' + cue + ' ')) hits++;
      } else {
        hits += words.filter((w) => w === cue || w === cue + 's').length;
      }
    }
    if (hits > 0) found.push([topic, hits]);
  });
  return found
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => t);
}
