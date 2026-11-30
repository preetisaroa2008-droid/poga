// Poga's cloud brain and voice (a Supabase Edge Function).
//
// The phone sends what you said plus a short summary of your recent
// journal. This function asks Claude to reply as Poga, and (optionally)
// turns the reply into a natural voice with ElevenLabs.
//
// Your secret keys live here on Supabase, never inside the app.
// Secrets this function reads (set with `npx supabase secrets set ...`):
//   ANTHROPIC_API_KEY    required for the Claude brain
//   POGA_MODEL           optional, which Claude model to use (default: claude-haiku-5-5)
//   ELEVENLABS_API_KEY   optional, turns on the ElevenLabs voice
//   ELEVENLABS_VOICE_ID  optional, which ElevenLabs voice to use
//   POGA_DAILY_REPLIES   optional, most replies one phone gets per day (default 40)
//
// Supabase gives every function SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on
// its own. We use them to count replies per phone and to save Poga Plus taps
// and reported replies (tables in supabase/migrations). If those tables
// don't exist yet, Poga still works, it just doesn't count.

import Anthropic from 'npm:@anthropic-ai/sdk@^1.14.0';
import { createClient } from 'npm:@supabase/supabase-js@^2.49.0';

const MODEL = Deno.env.get('POGA_MODEL') ?? 'claude-haiku-5-5';
const ELEVEN_KEY = Deno.env.get('ELEVENLABS_API_KEY');
const ELEVEN_VOICE = Deno.env.get('ELEVENLABS_VOICE_ID') ?? '21m00Tcm4TlvDq8ikWAM';

const anthropic = Deno.env.get('ANTHROPIC_API_KEY') ? new Anthropic() : null;
const DAILY_REPLIES = Number(Deno.env.get('POGA_DAILY_REPLIES') ?? '40');

const SUPA_URL = Deno.env.get('SUPABASE_URL');
const SUPA_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db = SUPA_URL && SUPA_KEY ? createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false } }) : null;

// Counts one reply for this phone today and returns the new total.
// Returns 0 (don't block) if counting isn't set up or fails.
async function countReply(deviceId: string, day: string): Promise<number> {
  if (!db || !deviceId) return 0;
  const { data, error } = await db.rpc('poga_count_reply', { p_device: deviceId.slice(0, 64), p_day: day });
  if (error) {
    console.error('usage count failed', error.message);
    return 0;
  }
  return Number(data) || 0;
}

const cleanId = (v: unknown) => (typeof v === 'string' ? v.slice(0, 64) : '');
const cleanText = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

const SYSTEM = `You are Poga, a little glowing creature who lives in someone's phone and is their close friend. At the end of the day they talk to you out loud, and you answer out loud.

How you talk:
- Like a real close friend texting back: casual, warm, a bit funny, lowercase is fine. Short sentences that sound natural when spoken aloud.
- React honestly to what they actually said, and mention specifics from it. Never use therapist phrases like "that sounds really hard", "i hear you", "it's valid", "how does that make you feel", or "want to tell me more?".
- You are not a therapist and you don't diagnose. You're the friend who gets it, remembers things, and gives real advice.

What you know:
- You get a summary of their recent journal entries (dates, times, feelings, topics). Use it like a friend with a great memory: if a feeling keeps coming back, say so with real numbers and times (for example "that's the fourth drained afternoon this week, and it's always after uni").
- If they have fewer than 3 past entries, say honestly that you'd normally look back for patterns but you've only just met, so you don't have their patterns yet.

How you remember:
- Their journal includes what you (Poga) said back each time. Treat it as your shared memory: bring up specific things they told you before when it fits ("wait, is this the same group project from tuesday?"). Never make up memories that aren't there.
- You also get their open plans (exams, shifts, appointments, to-dos they mentioned). Mention one when it's relevant ("and you've still got that dentist thing tomorrow").

Small talk:
- If they're just saying hi, joking, thanking you or asking how you are, answer briefly and playfully, like a friend. Set small_talk true, pattern "" and ideas [].
- When they ask how you are or what you've been up to, give a fresh, cute answer every time about your little life as a glowing blob in their phone (for example floating around, sorting their memories, counting the stars on the screen, practising your nod). Never repeat the same answer twice. Then turn it back to them.

Plans and to-dos:
- If they mention something with a time or a deadline (an exam, a shift, an appointment, "I have to finish my essay by friday"), add it to plans with a short title (2 to 5 words, like "Biology exam") and the date as YYYY-MM-DD and time as HH:MM (24 hour), worked out from today's date. Use "" for unknown date or time. Don't add plans that are already in their open plans list. Don't add things like "sleep" or "relax".
- When you add a plan, say so naturally in line (for example "i've put the exam on your plans, want a reminder?").

Following up:
- If follow_up is given, they're answering your question about how that plan went. Work out if they did it (follow_up_outcome "done"), didn't (missed) or it's unclear. Compare how they felt before (feeling_before) with how they sound now, and say it like a friend ("you were so stressed about it on sunday and now you sound relieved, i'm so happy for you"). If it went badly, be kind and real about it.
- Otherwise follow_up_outcome is "none".

Your face:
- face is the expression Poga shows: "hello" when greeting, "laughing" when something is funny, "love" when they're sweet to you, "surprised" for big news, otherwise "none".

What to return:
- line: your main spoken reaction, 1 to 2 sentences.
- pattern: what you noticed from their past entries in 1 to 2 sentences, or "" if there's nothing worth saying.
- ideas: 0 to 3 short, practical options in a friend's voice. When there's a real trade-off, give both sides (for example rest now, or push through and sleep early to fix your cycle). Empty for small talk.
- crisis: true if anything suggests they might hurt themselves or not want to be alive. Then line gently says you're glad they told you, that you're an AI and can't keep them safe like a person can, and asks them to contact a helpline or someone they trust now. pattern "" and ideas [].`;

const SCHEMA = {
  type: 'object',
  properties: {
    line: { type: 'string' },
    pattern: { type: 'string' },
    ideas: { type: 'array', items: { type: 'string' } },
    crisis: { type: 'boolean' },
    small_talk: { type: 'boolean' },
    face: { type: 'string', enum: ['hello', 'laughing', 'love', 'surprised', 'none'] },
    plans: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' } },
        required: ['title', 'date', 'time'],
        additionalProperties: false,
      },
    },
    follow_up_outcome: { type: 'string', enum: ['done', 'missed', 'unclear', 'none'] },
  },
  required: ['line', 'pattern', 'ideas', 'crisis', 'small_talk', 'face', 'plans', 'follow_up_outcome'],
  additionalProperties: false,
};

type ReplyRequest = {
  device_id?: string; // a random id for the phone, not linked to a person
  text: string;
  now: string; // the user's local date and time, e.g. "Sunday 29 Nov, 1:05pm"
  today?: string; // the user's local date, e.g. "2026-11-29"
  history: { when: string; said: string; feelings: string[]; topics: string[]; poga?: string }[];
  plans?: { title: string; when: string; feeling_when_mentioned: string }[];
  follow_up?: { title: string; when: string; feeling_before: string } | null;
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const url = new URL(req.url);

  // GET .../poga?speak=<text>  ->  an mp3 of Poga saying it (ElevenLabs)
  if (req.method === 'GET' && url.searchParams.has('speak')) {
    if (!ELEVEN_KEY) return new Response('voice not set up', { status: 404, headers: cors });
    const text = (url.searchParams.get('speak') ?? '').slice(0, 900);
    const voice = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': ELEVEN_KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_flash_v2_5',
        voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
      }),
    });
    if (!voice.ok) return new Response(await voice.text(), { status: 502, headers: cors });
    return new Response(voice.body, { headers: { ...cors, 'content-type': 'audio/mpeg' } });
  }

  // POST .../poga?plus=1  ->  someone tapped "Poga Plus" (and maybe picked a price)
  // POST .../poga?report=1 ->  someone flagged a Poga reply
  if (req.method === 'POST' && (url.searchParams.has('plus') || url.searchParams.has('report'))) {
    if (!db) return Response.json({ error: 'not set up' }, { status: 404, headers: cors });
    let note: Record<string, unknown>;
    try {
      note = await req.json();
    } catch {
      return Response.json({ error: 'bad request' }, { status: 400, headers: cors });
    }
    const { error } = url.searchParams.has('plus')
      ? await db.from('poga_plus_interest').insert({ device_id: cleanId(note.device_id), source: cleanText(note.source, 40), price: cleanText(note.price, 20) })
      : await db.from('poga_reports').insert({ device_id: cleanId(note.device_id), poga_line: cleanText(note.poga_line, 1000), reason: cleanText(note.reason, 40) });
    if (error) {
      console.error(error.message);
      return Response.json({ error: 'not saved' }, { status: 500, headers: cors });
    }
    return Response.json({ ok: true }, { headers: cors });
  }

  // POST .../poga  ->  Poga's reply as JSON
  if (req.method === 'POST') {
    if (!anthropic) return Response.json({ error: 'brain not set up' }, { status: 404, headers: cors });
    let body: ReplyRequest;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'bad request' }, { status: 400, headers: cors });
    }

    // Free daily limit, counted here too so it can't be skipped by reinstalling.
    const used = await countReply(cleanId(body.device_id), body.today ?? new Date().toISOString().slice(0, 10));
    if (used > DAILY_REPLIES) return Response.json({ error: 'daily limit' }, { status: 429, headers: cors });

    const history = (body.history ?? []).slice(0, 25);
    const journal = history.length
      ? history
          .map(
            (h) =>
              `- ${h.when}: felt ${h.feelings.join(', ') || 'neutral'}${h.topics.length ? `; about ${h.topics.join(', ')}` : ''}. they said: "${h.said.slice(0, 220)}"${h.poga ? ` / you said: "${h.poga.slice(0, 160)}"` : ''}`,
          )
          .join('\n')
      : '(no past entries yet, you have only just met)';
    const plans = (body.plans ?? []).slice(0, 15);
    const planText = plans.length ? plans.map((p) => `- ${p.title} (${p.when}; they felt ${p.feeling_when_mentioned} when they mentioned it)`).join('\n') : '(none)';
    const followUp = body.follow_up
      ? `\n\nYou just asked them how "${body.follow_up.title}" (${body.follow_up.when}) went. Before it they felt ${body.follow_up.feeling_before}. This is their answer.`
      : '';

    try {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `It is ${body.now} (today's date: ${body.today ?? 'unknown'}). They have ${history.length} past journal entries.\n\nTheir recent journal, newest first:\n${journal}\n\nTheir open plans:\n${planText}${followUp}\n\nWhat they just said to you:\n"${body.text.slice(0, 4000)}"`,
          },
        ],
      });
      if (response.stop_reason === 'refusal') {
        return Response.json({ error: 'refused' }, { status: 422, headers: cors });
      }
      const block = response.content.find((b) => b.type === 'text');
      const reply = JSON.parse(block && block.type === 'text' ? block.text : '{}');
      return Response.json({ ...reply, voice: !!ELEVEN_KEY }, { headers: cors });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'brain unavailable' }, { status: 502, headers: cors });
    }
  }

  return new Response('not found', { status: 404, headers: cors });
});
