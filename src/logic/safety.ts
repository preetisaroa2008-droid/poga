// safety.ts
// Poga is a friend, not a doctor. If someone says something that suggests
// they might hurt themselves, Poga stops being playful, says so kindly,
// and shows real people they can call right now.

export type Helpline = {
  name: string;
  detail: string;
  phone?: string; // tap to call
  sms?: string; // tap to text
  url?: string;
};

export type Region = 'AU' | 'US' | 'UK' | 'OTHER';

export const HELPLINES: Record<Region, { label: string; lines: Helpline[] }> = {
  AU: {
    label: 'Australia',
    lines: [
      { name: 'Emergency', detail: 'If you are in danger right now', phone: '000' },
      { name: 'Lifeline', detail: '24/7 crisis support, call or text', phone: '131114', sms: '0477131114' },
      { name: 'Beyond Blue', detail: '24/7 support for anxiety and depression', phone: '1300224636' },
      { name: 'Kids Helpline', detail: 'Ages 5 to 25, 24/7', phone: '1800551800' },
    ],
  },
  US: {
    label: 'United States',
    lines: [
      { name: 'Emergency', detail: 'If you are in danger right now', phone: '911' },
      { name: '988 Lifeline', detail: '24/7 call or text', phone: '988', sms: '988' },
    ],
  },
  UK: {
    label: 'United Kingdom',
    lines: [
      { name: 'Emergency', detail: 'If you are in danger right now', phone: '999' },
      { name: 'Samaritans', detail: '24/7, free to call', phone: '116123' },
      { name: 'Shout', detail: 'Text SHOUT to 85258', sms: '85258' },
    ],
  },
  OTHER: {
    label: 'Anywhere else',
    lines: [
      { name: 'Find a Helpline', detail: 'Free, confidential helplines in your country', url: 'https://findahelpline.com' },
    ],
  },
};

// Guess the country from the phone's settings (for example "en-AU" -> AU).
export function guessRegion(): Region {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    if (/-AU\b/i.test(locale) || tz.startsWith('Australia/')) return 'AU';
    if (/-GB\b/i.test(locale) || tz === 'Europe/London') return 'UK';
    if (/-US\b/i.test(locale) || tz.startsWith('America/')) return 'US';
  } catch {
    // ignore and fall through
  }
  return 'AU';
}

// Phrases that mean "stop and show support". This list is deliberately
// broad: showing help when it wasn't needed is far better than missing it.
const CRISIS_PATTERNS: RegExp[] = [
  /\bkill(ing)? my ?self\b/,
  /\bkms\b/,
  /\bsuicid/,
  /\bend (it all|my life|things)\b/,
  /\b(want|wanna|going) to die\b/,
  /\bwish i (was|were) dead\b/,
  /\bwish i (wasnt|werent) (here|alive|born)\b/,
  /\b(dont|do not) want to (be here|live|be alive|exist|wake up)\b/,
  /\bno reason to live\b/,
  /\bbetter off (dead|without me)\b/,
  /\b(hurt|harm|cut|cutting) my ?self\b/,
  /\bself ?harm/,
  /\boverdose\b/,
  /\btake my (own )?life\b/,
  /\bcant (go on|do this anymore|keep going)\b/,
];

export function needsCrisisSupport(text: string): boolean {
  const clean = text.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');
  return CRISIS_PATTERNS.some((p) => p.test(clean));
}

export const CRISIS_REPLY =
  "hey. i'm really glad you told me, and i'm taking this seriously. i'm an AI, so i can't keep you safe the way a real person can. please reach out to someone right now, a helpline, a friend, anyone you trust. you don't have to go through this alone.";
