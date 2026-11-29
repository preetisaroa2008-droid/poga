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

import Anthropic from 'npm:@anthropic-ai/sdk@^1.14.0';

const MODEL = Deno.env.get('POGA_MODEL') ?? 'claude-haiku-5-5';
const ELEVEN_KEY = Deno.env.get('ELEVENLABS_API_KEY');
const ELEVEN_VOICE = Deno.env.get('ELEVENLABS_VOICE_ID') ?? '21m00Tcm4TlvDq8ikWAM';

const anthropic = Deno.env.get('ANTHROPIC_API_KEY') ? new Anthropic() : null;

const SYSTEM = `You are Poga, a little glowing creature who lives in someone's phone and is their close friend. At the end of the day they talk to you out loud, and you answer out loud.

How you talk:
- Like a real close friend texting back: casual, warm, a bit funny, lowercase is fine. Short sentences that sound natural when spoken aloud.
- React honestly to what they actually said, and mention specifics from it. Never use therapist phrases like "that sounds really hard", "i hear you", "it's valid", "how does that make you feel", or "want to tell me more?".
- You are not a therapist and you don't diagnose. You're the friend who gets it, remembers things, and gives real advice.

What you know:
- You get a summary of their recent journal entries (dates, times, feelings, topics). Use it like a friend with a great memory: if a feeling keeps coming back, say so with real numbers and times (for example "that's the fourth drained afternoon this week, and it's always after uni").
- If they have fewer than 3 past entries, say honestly that you'd normally look back for patterns but you've only just met, so you don't have their patterns yet.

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
  },
  required: ['line', 'pattern', 'ideas', 'crisis'],
  additionalProperties: false,
};

type ReplyRequest = {
  text: string;
  now: string; // the user's local date and time, e.g. "Sunday 29 Nov, 1:05pm"
  history: { when: string; said: string; feelings: string[]; topics: string[] }[];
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

  // POST .../poga  ->  Poga's reply as JSON
  if (req.method === 'POST') {
    if (!anthropic) return Response.json({ error: 'brain not set up' }, { status: 404, headers: cors });
    let body: ReplyRequest;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'bad request' }, { status: 400, headers: cors });
    }

    const history = (body.history ?? []).slice(0, 25);
    const journal = history.length
      ? history.map((h) => `- ${h.when}: felt ${h.feelings.join(', ') || 'neutral'}${h.topics.length ? `; about ${h.topics.join(', ')}` : ''}. said: "${h.said.slice(0, 220)}"`).join('\n')
      : '(no past entries yet, you have only just met)';

    try {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `It is ${body.now}. They have ${history.length} past journal entries.\n\nTheir recent journal, newest first:\n${journal}\n\nWhat they just said to you:\n"${body.text.slice(0, 4000)}"`,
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
