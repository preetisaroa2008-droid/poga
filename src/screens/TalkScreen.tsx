// TalkScreen.tsx
// The heart of Poga. No chat bubbles: you just talk to Poga, it listens,
// its face changes with what you're saying, and then it answers out loud.
// Everything you say is quietly saved to your journal.

import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, MoodChip, SafetyLine } from '../components/Common';
import { KeyboardIcon, MicIcon, PauseIcon, SendIcon, SpeakerIcon } from '../components/Icons';
import Poga, { colorForMood, PogaMood } from '../components/Poga';
import CalendarButtons from '../components/CalendarButtons';
import PlusSheet, { PlusSource } from '../components/PlusSheet';
import SupportSheet from '../components/SupportSheet';
import { detectEmotions, EMOTIONS, EmotionId } from '../logic/emotions';
import { JournalEntry, makeId, useJournal } from '../logic/journal';
import {
  buildPogaResponse,
  followUpQuestion,
  followUpReply,
  greetingFor,
  liveFace,
  outOfTalksLine,
  PogaResponse,
  smallTalk,
  spokenVersion,
  startOfDay,
  thePlan,
} from '../logic/pogaVoice';
import { findPlans, fromDateAndTime, FoundPlan, Plan, planToFollowUp, usePlans, whenLabel } from '../logic/plans';
import { askForNotifications, cancelReminders, scheduleReminders } from '../logic/reminders';
import { needsCrisisSupport } from '../logic/safety';
import { askCloud, OUT_OF_TALKS, reportReply } from '../logic/pogaCloud';
import { FREE_TALKS_PER_DAY, useUsage } from '../logic/usage';
import { speak, stopSpeaking, unlockSpeech } from '../logic/pogaSpeaker';
import { useVoice } from '../logic/useVoice';
import { colors, fonts, radius } from '../theme';

type Phase = 'idle' | 'listening' | 'typing' | 'thinking' | 'responding';

// How long a pause (in milliseconds) means "I've finished, your turn".
const SILENCE_MS = 1800;

export default function TalkScreen({ onOpenJournal }: { onOpenJournal: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { entries, addEntry } = useJournal();
  const { plans, addPlans, updatePlan } = usePlans();
  const [notedPlans, setNotedPlans] = useState<Plan[]>([]);
  const [remindersOn, setRemindersOn] = useState(false);
  const voice = useVoice();
  const usage = useUsage();
  const [plusOpen, setPlusOpen] = useState<PlusSource | null>(null);
  const [reported, setReported] = useState(false);

  const [phase, setPhase] = useState<Phase>('idle');
  const [typed, setTyped] = useState('');
  const [liveMood, setLiveMood] = useState<EmotionId[]>([]);
  const [response, setResponse] = useState<PogaResponse | null>(null);
  const [savedEntry, setSavedEntry] = useState<JournalEntry | null>(null);
  const [mood, setMood] = useState<PogaMood>('idle');
  const [bounceKey, setBounceKey] = useState(0);
  const [talking, setTalking] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [support, setSupport] = useState<{ open: boolean; urgent: boolean }>({ open: false, urgent: false });

  // Hands-free mode: like a phone call with Poga. It records while you talk,
  // notices when you've paused, answers, then starts listening again.
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeRef = useRef(false);
  const soundOnRef = useRef(true);
  handsFreeRef.current = handsFree;
  soundOnRef.current = soundOn;

  const todayCount = entries.filter((e) => e.createdAt >= startOfDay(Date.now()) && !e.sample).length;
  // A plan that's already happened, that Poga wants to ask you about.
  const pendingFollowUp = useMemo(() => planToFollowUp(plans), [plans, entries.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const followUpLine = useMemo(() => (pendingFollowUp ? followUpQuestion(pendingFollowUp) : null), [pendingFollowUp?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const greeting = useMemo(() => followUpLine ?? greetingFor(Date.now(), todayCount), [todayCount, followUpLine]);

  // What you're saying right now (spoken or typed).
  const current = phase === 'typing' ? typed : voice.transcript;

  // Poga's face follows your words while you talk.
  useEffect(() => {
    if (phase !== 'listening' && phase !== 'typing') return;
    const t = setTimeout(() => {
      if (needsCrisisSupport(current)) {
        setMood('caring');
        setLiveMood([]);
        return;
      }
      const face = liveFace(current);
      if (face) {
        setMood(face);
        return;
      }
      const reading = detectEmotions(current);
      const found = reading.top.filter((id) => id !== 'neutral');
      setLiveMood(found);
      // Poga's face shows the rough feeling first, because that's what it's listening for.
      setMood(found.find((id) => EMOTIONS[id].valence < 0) ?? found[0] ?? 'listening');
    }, 350);
    return () => clearTimeout(t);
  }, [current, phase]);

  // Start listening on its own when the app opens, if you've already
  // allowed the microphone (just like a voice call).
  // (Not on the website: browsers only allow the mic after you tap something.)
  useEffect(() => {
    if (!voice.available || Platform.OS === 'web') return;
    voice.hasPermission().then((ok) => {
      if (ok) startHandsFree();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.available]);

  // When you stop talking for a moment, Poga takes its turn.
  useEffect(() => {
    if (phase !== 'listening' || !voice.transcript.trim()) return;
    const t = setTimeout(() => voice.stop(), SILENCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.transcript, phase]);

  // When the microphone stops, Poga answers (or keeps listening if you
  // didn't say anything yet).
  const wasListening = useRef(false);
  useEffect(() => {
    if (wasListening.current && !voice.listening && phase === 'listening') {
      if (voice.transcript.trim()) finish(voice.transcript, true);
      else if (handsFreeRef.current) setTimeout(listenAgain, 250);
      else backToIdle();
    }
    wasListening.current = voice.listening;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.listening]);

  useEffect(() => () => stopSpeaking(), []);

  function backToIdle() {
    setPhase('idle');
    setMood('idle');
    setLiveMood([]);
  }

  const startingRef = useRef(false);
  async function listenAgain() {
    if (!handsFreeRef.current || startingRef.current || voice.listening) return;
    startingRef.current = true;
    voice.reset();
    const ok = await voice.start();
    startingRef.current = false;
    if (ok) {
      setPhase('listening');
      if (!response) setMood('listening');
    } else {
      setHandsFree(false);
      // If the browser wouldn't let Poga listen, offer typing instead.
      if (Platform.OS === 'web') openTyping();
      else backToIdle();
    }
  }

  async function startHandsFree() {
    stopSpeaking();
    setTalking(false);
    handsFreeRef.current = true;
    setHandsFree(true);
    await listenAgain();
  }

  function pauseHandsFree() {
    handsFreeRef.current = false;
    setHandsFree(false);
    stopSpeaking();
    setTalking(false);
    if (phase === 'listening') {
      if (voice.transcript.trim()) voice.stop(); // Poga still answers what you said
      else {
        voice.abort();
        if (!response) backToIdle();
        else setPhase('responding');
      }
    }
  }

  // After Poga finishes talking, hand the turn back to you.
  function afterPogaSpoke() {
    setTalking(false);
    if (handsFreeRef.current) listenAgain();
  }

  async function onMicPress() {
    unlockSpeech();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (handsFree) {
      pauseHandsFree();
      return;
    }
    if (!voice.available) {
      // Expo Go can't listen hands-free, so use the keyboard's microphone.
      openTyping();
      return;
    }
    setResponse(null);
    setSavedEntry(null);
    startHandsFree();
  }

  function openTyping() {
    if (handsFreeRef.current) {
      handsFreeRef.current = false;
      setHandsFree(false);
      voice.abort();
    }
    stopSpeaking();
    setTalking(false);
    setResponse(null);
    setSavedEntry(null);
    setTyped('');
    setPhase('typing');
    setMood('listening');
  }

  function finish(text: string, spoken: boolean) {
    const clean = text.trim();
    if (!clean) return backToIdle();
    setPhase('thinking');
    setMood('thinking');
    setLiveMood([]);

    const startedAt = Date.now();
    const reading = detectEmotions(clean);
    const roughFeeling = reading.top.find((id) => EMOTIONS[id].valence < 0) ?? reading.primary;
    const followPlan = pendingFollowUp;
    let local = buildPogaResponse(clean, reading, entries);
    let localPlans: FoundPlan[] = [];
    if (!local.crisis) {
      const chat = smallTalk(clean, entries, plans);
      if (chat) local = chat;
      else if (followPlan) {
        const f = followUpReply(followPlan, clean, reading);
        local = { ...local, line: f.line, pattern: undefined, ideas: [], followUp: { planId: followPlan.id, outcome: f.outcome } };
      } else {
        localPlans = findPlans(clean);
      }
    }
    // Ask the cloud brain if it's set up; otherwise use Poga's on-phone brain.
    // Crisis replies always come from the phone so they're instant and reliable.
    // Free plan: once today's talks are used up, Poga still saves what you said
    // to your journal, but skips the full (AI) reply. Crisis is never limited.
    const limitedHere = !local.crisis && !usage.canTalk(startedAt);
    const cloud = local.crisis || limitedHere ? Promise.resolve(null) : askCloud(clean, entries, plans, followPlan);

    cloud.then(async (answer) => {
      const limited = limitedHere || answer === OUT_OF_TALKS;
      const fromCloud = answer === OUT_OF_TALKS ? null : answer;
      // a short pause so Poga looks like it's thinking, even when it's instant
      const wait = 700 - (Date.now() - startedAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      let reply: PogaResponse = fromCloud && !local.crisis ? { ...fromCloud, crisis: fromCloud.crisis } : { ...local };
      if (limited) {
        reply = { ...reply, line: outOfTalksLine(), pattern: undefined, ideas: [], smallTalk: false, face: undefined, outOfTalks: true };
      } else if (!reply.crisis) {
        usage.recordReply();
      }
      setReported(false);

      // Plans you mentioned ("exam tomorrow at 9").
      const found: FoundPlan[] = fromCloud
        ? fromCloud.cloudPlans.map((p) => ({ title: p.title.trim(), ...fromDateAndTime(p.date, p.time) }))
        : localPlans;
      const known = new Set(plans.filter((p) => p.status === 'open').map((p) => p.title.toLowerCase()));
      const newPlans: Plan[] = found
        .filter((f) => !known.has(f.title.toLowerCase()))
        .map((f) => ({
          id: makeId(),
          title: f.title,
          when: f.when,
          allDay: f.allDay,
          createdAt: Date.now(),
          feelingBefore: roughFeeling,
          status: 'open',
          remind: false,
          followedUp: false,
        }));
      if (newPlans.length) {
        addPlans(newPlans);
        if (!fromCloud) {
          const names = newPlans.map((p) => thePlan(p.title));
          reply.planNote = `i've put ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]} on your plans. ${Platform.OS === 'web' ? 'want it in your calendar?' : 'want a reminder?'}`;
        }
      }
      setNotedPlans(newPlans);
      setRemindersOn(false);

      // You told Poga how a plan went.
      if (reply.followUp) {
        const { planId, outcome } = reply.followUp;
        const plan = plans.find((p) => p.id === planId);
        updatePlan(planId, {
          followedUp: true,
          status: outcome === 'missed' ? 'missed' : outcome === 'done' ? 'done' : 'open',
          feelingAfter: reading.primary,
        });
        if (plan && outcome !== 'unclear') cancelReminders(plan);
      }

      const entry: JournalEntry = {
        id: makeId(),
        createdAt: Date.now(),
        text: clean,
        spoken,
        primary: reading.primary,
        emotions: reading.top.map((id) => ({ id, score: reading.scores[id] ?? 1 })),
        intensity: reading.intensity,
        valence: reading.valence,
        topics: reading.topics,
        pogaLine: reply.line,
        pogaPattern: reply.pattern,
        pogaIdeas: reply.ideas,
        crisis: reply.crisis,
      };
      // Just saying hi isn't a journal entry.
      if (!reply.smallTalk || reply.crisis) {
        addEntry(entry);
        setSavedEntry(entry);
      } else {
        setSavedEntry(null);
      }
      setResponse(reply);
      setPhase('responding');

      const rough = reading.top.find((id) => EMOTIONS[id].valence < 0);
      setMood(reply.crisis ? 'caring' : (reply.face ?? (reply.smallTalk ? 'happy' : (rough ?? reading.primary))));
      setBounceKey((k) => k + 1);

      if (reply.crisis || limited) {
        handsFreeRef.current = false;
        setHandsFree(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        if (reply.crisis) setSupport({ open: true, urgent: true });
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      if (soundOnRef.current) {
        setTalking(true);
        speak(spokenVersion(reply), { onDone: afterPogaSpoke });
      } else if (handsFreeRef.current) {
        setTimeout(listenAgain, 1500);
      }
    });
  }

  async function turnOnReminders() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const ok = await askForNotifications();
    if (!ok) {
      setRemindersOn(false);
      return;
    }
    for (const p of notedPlans) {
      const ids = await scheduleReminders(p);
      updatePlan(p.id, { remind: true, notificationIds: ids });
    }
    setRemindersOn(true);
  }

  function toggleSound() {
    if (soundOn && talking) {
      stopSpeaking();
      afterPogaSpoke();
    }
    setSoundOn(!soundOn);
  }

  // Keep Poga's last answer on screen while it waits for you to talk again.
  const showReply = !!response && (phase === 'responding' || (phase === 'listening' && !voice.transcript));
  const pogaSize = Math.min(width * 0.6, phase === 'typing' ? 160 : showReply ? 130 : 250, height * 0.27);
  const tint = colorForMood(mood);
  const pillState: PillState = talking ? 'talking' : phase === 'listening' ? 'recording' : phase === 'thinking' ? 'thinking' : handsFree ? 'waiting' : 'off';
  const dateLabel = new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        {/* top bar */}
        <View style={styles.topBar}>
          <Text style={styles.date}>{dateLabel}</Text>
          {pillState === 'off' ? (
            <TalksLeft left={usage.talksLeft} onPlus={() => setPlusOpen('talk_badge')} />
          ) : (
            <StatusPill state={pillState} />
          )}
          <Pressable onPress={toggleSound} hitSlop={10} style={styles.iconBtn}>
            <SpeakerIcon size={18} muted={!soundOn} color={colors.subtleText} />
          </Pressable>
        </View>

        {/* Poga */}
        <View style={styles.pogaArea}>
          <Poga mood={mood} size={pogaSize} level={voice.level} talking={talking} bounceKey={bounceKey} nodding={phase === 'listening' && !!voice.transcript} />
        </View>

        {/* what Poga says / what Poga hears */}
        <ScrollView style={styles.captionArea} contentContainerStyle={styles.captionContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {phase === 'idle' && (
            <Animated.View key="idle" entering={FadeIn.duration(500)} style={{ alignItems: 'center' }}>
              <Text style={styles.pogaLine}>{greeting}</Text>
              {!followUpLine && <Text style={styles.hint}>
                {usage.talksLeft === 0 && !usage.inTalk()
                  ? "that's our free talks for today. you can still talk and i'll save it to your journal."
                  : voice.available ? "tap the mic and just talk. i'll remember it for you." : 'tap the mic and talk to me. i’ll remember it for you.'}
              </Text>}

            </Animated.View>
          )}

          {phase === 'listening' && !showReply && (
            <Animated.View key="listen" entering={FadeIn} style={{ alignItems: 'center', width: '100%' }}>
              <Text style={styles.listeningLabel}>poga is listening</Text>
              {/* Your words stay hidden here: they're saved to the journal behind the scenes. */}
              <Animated.Text key={reactionFor(liveMood, !!voice.transcript)} entering={FadeIn.duration(300)} style={styles.liveText}>
                {reactionFor(liveMood, !!voice.transcript)}
              </Animated.Text>
              <LiveMoods ids={liveMood} />
            </Animated.View>
          )}

          {phase === 'typing' && (
            <Animated.View key="typing" entering={FadeIn} style={{ alignItems: 'center', width: '100%' }}>
              <LiveMoods ids={liveMood} />
            </Animated.View>
          )}

          {phase === 'thinking' && (
            <Animated.View key="think" entering={FadeIn} exiting={FadeOut}>
              <Text style={styles.hint}>hmm, let me think about that…</Text>
            </Animated.View>
          )}

          {showReply && response && (
            <View style={{ width: '100%' }}>
              <Animated.Text entering={FadeInDown.duration(500)} style={[styles.pogaLine, styles.replyLine]}>
                {response.line}
              </Animated.Text>
              {response.planNote && (
                <Animated.Text entering={FadeInDown.delay(150).duration(500)} style={styles.planNote}>
                  {response.planNote}
                </Animated.Text>
              )}

              {notedPlans.length > 0 && (
                <Animated.View entering={FadeInDown.delay(250).duration(500)}>
                  <GlassCard style={styles.insightCard}>
                    <Text style={styles.cardLabel}>added to your plans</Text>
                    {notedPlans.map((p) => (
                      <View key={p.id} style={styles.planRow}>
                        <View style={[styles.ideaDot, { backgroundColor: colors.accent }]} />
                        <Text style={styles.ideaText}>
                          {p.title} <Text style={styles.planWhen}>· {whenLabel(p)}</Text>
                        </Text>
                      </View>
                    ))}
                    {Platform.OS === 'web' ? null : remindersOn ? (
                      <Text style={styles.remindDone}>reminders on. i'll check in after, too.</Text>
                    ) : (
                      <Pressable onPress={turnOnReminders} style={styles.remindBtn} accessibilityRole="button">
                        <Text style={styles.remindBtnText}>remind me</Text>
                      </Pressable>
                    )}
                    <CalendarButtons plans={notedPlans} />
                  </GlassCard>
                </Animated.View>
              )}

              {response.crisis && (
                <Animated.View entering={FadeInDown.delay(250).duration(500)}>
                  <Pressable onPress={() => setSupport({ open: true, urgent: true })} style={styles.crisisBtn}>
                    <Text style={styles.crisisBtnText}>Talk to someone now</Text>
                  </Pressable>
                </Animated.View>
              )}

              {response.outOfTalks && (
                <Animated.View entering={FadeInDown.delay(250).duration(500)}>
                  <GlassCard style={styles.insightCard}>
                    <Text style={styles.cardLabel}>free talks used up</Text>
                    <Text style={styles.cardText}>
                      You've had your {FREE_TALKS_PER_DAY} free talks today. They come back at midnight. Until then I'll keep saving what you tell me.
                    </Text>
                    <Pressable onPress={() => setPlusOpen('limit')} style={styles.remindBtn} accessibilityRole="button">
                      <Text style={styles.remindBtnText}>want more? see Poga Plus</Text>
                    </Pressable>
                  </GlassCard>
                </Animated.View>
              )}

              {response.pattern && (
                <Animated.View entering={FadeInDown.delay(350).duration(500)}>
                  <GlassCard style={styles.insightCard}>
                    <Text style={styles.cardLabel}>{response.isNewFriend ? 'we just met' : 'what i’ve noticed'}</Text>
                    <Text style={styles.cardText}>{response.pattern}</Text>
                  </GlassCard>
                </Animated.View>
              )}

              {response.ideas.length > 0 && (
                <Animated.View entering={FadeInDown.delay(600).duration(500)}>
                  <GlassCard style={styles.insightCard}>
                    <Text style={styles.cardLabel}>if you want my take</Text>
                    {response.ideas.map((idea, i) => (
                      <View key={i} style={styles.ideaRow}>
                        <View style={[styles.ideaDot, { backgroundColor: tint }]} />
                        <Text style={styles.ideaText}>{idea}</Text>
                      </View>
                    ))}
                  </GlassCard>
                </Animated.View>
              )}

              {savedEntry && (
                <Animated.View entering={FadeIn.delay(900)} style={styles.savedRow}>
                  {savedEntry.emotions.filter((e) => e.id !== 'neutral').map((e) => (
                    <MoodChip key={e.id} id={e.id} small />
                  ))}
                  <Pressable onPress={onOpenJournal} hitSlop={8}>
                    <Text style={styles.savedText}>saved to your journal ›</Text>
                  </Pressable>
                </Animated.View>
              )}

              {/* Google Play asks AI apps to let people flag a bad reply. */}
              {!response.crisis && !response.outOfTalks && (
                <Pressable
                  onPress={() => {
                    if (reported) return;
                    setReported(true);
                    reportReply(response.line, 'user_flagged');
                  }}
                  hitSlop={8}
                  style={styles.reportBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Report this reply"
                >
                  <Text style={styles.reportText}>{reported ? 'thanks, we’ll look at that reply' : 'reply felt off? report it'}</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>

        {/* quiet typing box */}
        {phase === 'typing' && (
          <Animated.View entering={FadeInDown.duration(300)} style={styles.typeBox}>
            {!voice.available && <Text style={styles.typeHint}>tip: tap the 🎤 on your keyboard to talk instead of type</Text>}
            <View style={styles.typeRow}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder="say it however it comes out…"
                placeholderTextColor={colors.faintText}
                multiline
                autoFocus
                style={styles.input}
                selectionColor={colors.accent}
              />
              <Pressable
                onPress={() => {
                  unlockSpeech();
                  finish(typed, false);
                }}
                accessibilityLabel="Tell Poga"
                disabled={!typed.trim()}
                style={[styles.sendBtn, !typed.trim() && { opacity: 0.35 }]}
              >
                <SendIcon size={20} />
              </Pressable>
            </View>
            <Pressable onPress={backToIdle} hitSlop={8}>
              <Text style={styles.cancel}>never mind</Text>
            </Pressable>
          </Animated.View>
        )}

        {/* controls */}
        {phase !== 'typing' && (
          <View style={styles.controls}>
            <Pressable onPress={openTyping} style={styles.sideBtn} disabled={phase === 'thinking'} accessibilityLabel="Type instead">
              <KeyboardIcon size={20} color={colors.subtleText} />
              <Text style={styles.sideLabel}>type</Text>
            </Pressable>

            <MicButton active={handsFree} disabled={phase === 'thinking' && !handsFree} onPress={onMicPress} level={voice.level} />

            <View style={styles.sideBtn}>
              <Text style={styles.sideCount}>{entries.filter((e) => !e.sample).length}</Text>
              <Text style={styles.sideLabel}>entries</Text>
            </View>
          </View>
        )}
        {phase !== 'typing' && (
          <Text style={styles.micLabel}>
            {handsFree ? 'tap to pause' : phase === 'responding' ? 'tap to keep talking' : voice.available ? 'tap to start talking' : ' '}
          </Text>
        )}
        {voice.error && <Text style={styles.error}>{voice.error}</Text>}

        <View style={{ paddingBottom: 4 }}>
          <SafetyLine onPress={() => setSupport({ open: true, urgent: false })} />
        </View>
      </View>

      <PlusSheet visible={!!plusOpen} source={plusOpen ?? 'talk_badge'} onClose={() => setPlusOpen(null)} />
      <SupportSheet visible={support.open} urgent={support.urgent} onClose={() => setSupport({ open: false, urgent: false })} />
    </KeyboardAvoidingView>
  );
}

// "2 free talks left · Plus" in the top bar (tap it to see Poga Plus).
function TalksLeft({ left, onPlus }: { left: number; onPlus: () => void }) {
  return (
    <Pressable onPress={onPlus} hitSlop={8} style={styles.talksLeft} accessibilityRole="button" accessibilityLabel="See Poga Plus">
      <View style={styles.talkDots}>
        {Array.from({ length: FREE_TALKS_PER_DAY }, (_, i) => (
          <View key={i} style={[styles.talkDot, i < left && styles.talkDotOn]} />
        ))}
      </View>
      <Text style={styles.talksLeftText}>
        {left} free {left === 1 ? 'talk' : 'talks'} left · <Text style={styles.plusLink}>Plus</Text>
      </Text>
    </Pressable>
  );
}

// Poga's little reaction while you talk, instead of showing your words.
const REACTIONS: Partial<Record<EmotionId, string>> = {
  tired: 'oof…',
  sad: 'oh no…',
  lonely: 'aw, come here…',
  anxious: "hey, i'm here…",
  angry: 'wait, what?!',
  happy: 'ooh!',
  excited: 'no way!!',
  grateful: 'aww',
  calm: 'mm, nice',
};

function reactionFor(ids: EmotionId[], heardSomething: boolean): string {
  if (!heardSomething) return 'go on…';
  const rough = ids.find((id) => EMOTIONS[id].valence < 0);
  return REACTIONS[rough ?? ids[0]] ?? 'mm-hm…';
}

function LiveMoods({ ids }: { ids: EmotionId[] }) {
  if (ids.length === 0) return null;
  return (
    <Animated.View entering={FadeIn} style={styles.liveMoods}>
      <Text style={styles.soundsLike}>sounds like</Text>
      {ids.map((id) => (
        <Animated.View key={id} entering={FadeIn}>
          <MoodChip id={id} small />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

type PillState = 'recording' | 'talking' | 'thinking' | 'waiting' | 'off';

// The little "● Recording" badge at the top, like a voice call.
function StatusPill({ state }: { state: PillState }) {
  const dot = useSharedValue(1);
  useEffect(() => {
    dot.value = state === 'recording' ? withRepeat(withTiming(0.25, { duration: 700 }), -1, true) : withTiming(1);
  }, [state, dot]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: dot.value }));
  if (state === 'off') return <View />;
  const label = { recording: 'Recording', talking: 'Poga is talking', thinking: 'Thinking', waiting: 'Listening' }[state];
  const color = state === 'recording' ? '#FF5C6E' : state === 'talking' ? colors.lilac : colors.subtleText;
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.pill}>
      <Animated.View style={[styles.pillDot, { backgroundColor: color }, dotStyle]} />
      <Text style={styles.pillText}>{label}</Text>
    </Animated.View>
  );
}

function MicButton({ active: listening, disabled, onPress, level }: { active: boolean; disabled: boolean; onPress: () => void; level: ReturnType<typeof useSharedValue<number>> }) {
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = 0;
    ring.value = withRepeat(withTiming(1, { duration: listening ? 1300 : 2600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [listening, ring]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: (1 - ring.value) * (listening ? 0.55 : 0.28),
    transform: [{ scale: 1 + ring.value * (listening ? 0.7 : 0.4) }],
  }));
  const voiceStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + level.value * 0.35 }], opacity: 0.25 + level.value * 0.4 }));

  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={listening ? 'Pause' : 'Talk to Poga'} style={({ pressed }) => [styles.micWrap, { opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <Animated.View style={[styles.micRing, ringStyle]} />
      <Animated.View style={[styles.micRing, voiceStyle]} />
      <LinearGradient colors={listening ? ['#FFFFFF', '#E7DEFF'] : [colors.accent, colors.accentDeep]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.mic}>
        {listening ? <PauseIcon size={26} /> : <MicIcon size={32} />}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 36 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { color: colors.text, fontFamily: fonts.bodySemi, fontSize: 12.5 },
  date: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1.6 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  pogaArea: { alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  captionArea: { flex: 1, marginTop: -8 },
  captionContent: { alignItems: 'center', paddingBottom: 12, flexGrow: 1 },
  pogaLine: { color: colors.text, fontFamily: fonts.display, fontSize: 25, lineHeight: 32, textAlign: 'center', letterSpacing: -0.2 },
  replyLine: { fontSize: 22, lineHeight: 29 },
  hint: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, textAlign: 'center', marginTop: 10, maxWidth: 280 },
  listeningLabel: { color: colors.lilac, fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10 },
  planNote: { color: colors.subtleText, fontFamily: fonts.displayItalic, fontSize: 17, lineHeight: 24, textAlign: 'center', marginTop: -4, marginBottom: 10 },
  planRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 8 },
  planWhen: { color: colors.subtleText, fontFamily: fonts.body },
  remindBtn: { marginTop: 14, alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 18 },
  remindBtnText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 14 },
  remindDone: { marginTop: 12, color: colors.lilac, fontFamily: fonts.bodyMedium, fontSize: 13.5 },
  liveText: { color: colors.text, opacity: 0.78, fontFamily: fonts.displayItalic, fontSize: 20, lineHeight: 28, textAlign: 'center' },
  liveMoods: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', alignItems: 'center', marginTop: 14 },
  soundsLike: { color: colors.faintText, fontFamily: fonts.body, fontSize: 12.5, marginRight: 2 },
  insightCard: { marginTop: 14, paddingVertical: 15 },
  cardLabel: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 11.5, letterSpacing: 1.3, textTransform: 'uppercase', marginBottom: 7 },
  cardText: { color: colors.text, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  ideaRow: { flexDirection: 'row', gap: 10, marginTop: 6, alignItems: 'flex-start' },
  ideaDot: { width: 7, height: 7, borderRadius: 4, marginTop: 8 },
  ideaText: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21 },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  savedText: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12.5, marginLeft: 4 },
  crisisBtn: { alignSelf: 'center', marginTop: 16, backgroundColor: '#FFD8C4', paddingHorizontal: 22, paddingVertical: 13, borderRadius: radius.pill },
  crisisBtnText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 15 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginTop: 6 },
  sideBtn: { width: 64, alignItems: 'center', gap: 4 },
  sideLabel: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 11.5 },
  sideCount: { color: colors.subtleText, fontFamily: fonts.display, fontSize: 19 },
  micWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  micRing: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: colors.accentDeep },
  mic: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', shadowColor: colors.accentDeep, shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  micLabel: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 12, textAlign: 'center', marginTop: 2, height: 18 },
  error: { color: colors.danger, fontFamily: fonts.body, fontSize: 12.5, textAlign: 'center', marginTop: 4 },
  typeBox: { backgroundColor: colors.cardStrong, borderRadius: radius.card, borderWidth: 1, borderColor: colors.cardBorder, padding: 12, marginBottom: 6 },
  typeHint: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 12, marginBottom: 6, marginLeft: 4 },
  typeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  input: { flex: 1, minHeight: 44, maxHeight: 140, color: colors.text, fontFamily: fonts.body, fontSize: 16.5, lineHeight: 23, paddingHorizontal: 6, paddingTop: 8, paddingBottom: 8 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  reportBtn: { alignSelf: 'center', marginTop: 14, padding: 6 },
  reportText: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 12 },
  talksLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  talkDots: { flexDirection: 'row', gap: 4 },
  talkDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)' },
  talkDotOn: { backgroundColor: colors.accent },
  talksLeftText: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 12.5 },
  plusLink: { color: colors.lilac, fontFamily: fonts.bodySemi },
  cancel: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 12.5, textAlign: 'center', marginTop: 8 },
});
