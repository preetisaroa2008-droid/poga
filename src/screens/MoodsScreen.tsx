// MoodsScreen.tsx
// Looking back: how you've felt over the last couple of weeks, what you
// feel most, what's been on your mind, and Poga's honest take on it.

import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { GlassCard, MoodOrb, SectionTitle } from '../components/Common';
import Poga from '../components/Poga';
import { EMOTIONS, EmotionId, TOPIC_LABELS, TopicId } from '../logic/emotions';
import { JournalEntry, useJournal } from '../logic/journal';
import { startOfDay } from '../logic/pogaVoice';
import { colors, fonts, radius } from '../theme';

const DAY = 24 * 60 * 60 * 1000;

type DaySummary = { start: number; entries: JournalEntry[]; dominant: EmotionId | null; valence: number | null };

function summariseDays(entries: JournalEntry[], days: number): DaySummary[] {
  const today = startOfDay(Date.now());
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    const list = entries.filter((e) => e.createdAt >= start && e.createdAt < start + DAY);
    const totals = new Map<EmotionId, number>();
    list.forEach((e) => e.emotions.forEach((x) => totals.set(x.id, (totals.get(x.id) ?? 0) + x.score)));
    let dominant: EmotionId | null = null;
    totals.forEach((v, k) => {
      if (dominant === null || v > (totals.get(dominant) ?? 0)) dominant = k;
    });
    const valence = list.length ? list.reduce((s, e) => s + e.valence, 0) / list.length : null;
    return { start, entries: list, dominant, valence };
  });
}

function count<T>(items: T[]): [T, number][] {
  const m = new Map<T, number>();
  items.forEach((i) => m.set(i, (m.get(i) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function pogaTake(week: JournalEntry[]): { text: string; mood: EmotionId } {
  if (week.length === 0) return { text: "we haven't talked this week. tell me how it's going and i'll start keeping track.", mood: 'calm' };
  if (week.length < 3)
    return {
      text: `only ${week.length} ${week.length === 1 ? 'entry' : 'entries'} this week so far. talk to me a few more times and i'll have a proper read on how you're doing.`,
      mood: 'calm',
    };
  const feelings = count(week.flatMap((e) => e.emotions.slice(0, 2).map((x) => x.id)).filter((id) => id !== 'neutral'));
  const top = feelings[0]?.[0] ?? 'neutral';
  const good = week.filter((e) => e.valence > 0.3).length;
  const rough = week.filter((e) => e.valence < -0.3);
  const roughTopic = count(rough.flatMap((e) => e.topics))[0];

  if (good >= rough.length) {
    const goodTopic = count(week.filter((e) => e.valence > 0.3).flatMap((e) => e.topics))[0];
    return {
      text: `honestly? mostly a good week. ${good} of your ${week.length} entries were on the bright side${goodTopic ? `, and ${TOPIC_LABELS[goodTopic[0]]} had a lot to do with it` : ''}. keep doing whatever you're doing.`,
      mood: 'happy',
    };
  }
  const label = EMOTIONS[top].label;
  const advice: Partial<Record<EmotionId, string>> = {
    tired: 'protect your sleep a bit this week, even one early night helps.',
    anxious: "let's break things into smaller steps. you don't have to carry it all at once.",
    sad: 'be gentle with yourself, and maybe lean on your people a little.',
    angry: "it's okay to set a boundary or two.",
    lonely: 'try to plan one thing with someone this week, even something small.',
  };
  return {
    text: `you've been feeling ${label} a lot this week${roughTopic ? `, and ${TOPIC_LABELS[roughTopic[0]]} keeps coming up` : ''}. ${advice[top] ?? "i'm keeping an eye on it with you."}`,
    mood: top,
  };
}

// Draws a smooth curve through points.
function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y} ${c2x} ${c2y} ${p2.x} ${p2.y}`;
  }
  return d;
}

export default function MoodsScreen({ onTalk }: { onTalk: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { entries, addSampleWeek, removeSamples } = useJournal();

  const data = useMemo(() => {
    const now = Date.now();
    const week = entries.filter((e) => now - e.createdAt < 7 * DAY);
    const month = entries.filter((e) => now - e.createdAt < 30 * DAY);
    const days7 = summariseDays(entries, 7);
    const days14 = summariseDays(entries, 14);
    const feelings = count(month.flatMap((e) => e.emotions.slice(0, 2).map((x) => x.id)).filter((id) => id !== 'neutral'));
    const topics = count(month.flatMap((e) => e.topics)).slice(0, 5).map(([topic, n]) => {
      const withTopic = month.filter((e) => e.topics.includes(topic));
      const feel = count(withTopic.map((e) => e.primary).filter((id) => id !== 'neutral'))[0]?.[0] ?? 'neutral';
      return { topic, n, feel };
    });
    let streak = 0;
    for (let i = days14.length - 1; i >= 0; i--) {
      if (days14[i].entries.length) streak++;
      else if (i !== days14.length - 1) break;
    }
    return { week, month, days7, days14, feelings, topics, streak, take: pogaTake(week) };
  }, [entries]);

  const hasSamples = entries.some((e) => e.sample);
  const chartW = width - 40 - 36 - 42; // screen padding, card padding, axis labels
  const chartH = 120;

  if (entries.length === 0) {
    return (
      <View style={[styles.empty, { paddingTop: insets.top + 18 }]}>
        <Text style={[styles.title, { alignSelf: 'flex-start' }]}>Your moods</Text>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 100 }}>
          <Poga mood="thinking" size={130} />
          <Text style={styles.emptyTitle}>no patterns yet</Text>
          <Text style={styles.emptyBody}>after a few chats, poga starts noticing when you feel what, and why.</Text>
          <Pressable onPress={onTalk} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Talk to Poga</Text>
          </Pressable>
          <Pressable onPress={addSampleWeek} hitSlop={8}>
            <Text style={styles.linkText}>show me with a sample two weeks</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // the mood line
  const valued = data.days14.map((d, i) => ({ d, i })).filter(({ d }) => d.valence !== null);
  const pts = valued.map(({ d, i }) => ({
    x: 6 + (i / 13) * (chartW - 12),
    y: chartH / 2 - ((d.valence as number) / 2) * (chartH / 2 - 8),
    id: d.dominant,
  }));
  const line = smoothPath(pts);
  const area = pts.length > 1 ? `${line} L ${pts[pts.length - 1].x} ${chartH} L ${pts[0].x} ${chartH} Z` : '';
  const maxFeel = data.feelings[0]?.[1] ?? 1;

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 130, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Your moods</Text>
      <Text style={styles.subtitle}>the last two weeks, at a glance</Text>

      {/* Poga's take */}
      <Animated.View entering={FadeInDown.duration(450)}>
        <GlassCard style={[styles.takeCard, { borderColor: EMOTIONS[data.take.mood].color + '40' }]}>
          <View style={{ marginLeft: -18, marginVertical: -16 }}>
            <Poga mood={data.take.mood} size={78} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardLabel}>poga's take on your week</Text>
            <Text style={styles.takeText}>{data.take.text}</Text>
          </View>
        </GlassCard>
      </Animated.View>

      {/* stats */}
      <Animated.View entering={FadeInDown.delay(80).duration(450)} style={styles.stats}>
        <Stat value={String(data.week.length)} label="this week" />
        <Stat value={`${data.streak}`} label={data.streak === 1 ? 'day streak' : 'day streak'} />
        <Stat value={data.feelings[0] ? EMOTIONS[data.feelings[0][0]].label : '-'} label="felt most" small />
      </Animated.View>

      {/* this week */}
      <Animated.View entering={FadeInDown.delay(160).duration(450)}>
        <GlassCard style={styles.block}>
          <SectionTitle>this week</SectionTitle>
          <View style={styles.weekRow}>
            {data.days7.map((d, i) => {
              const isToday = i === 6;
              return (
                <View key={d.start} style={styles.weekDay}>
                  <View style={[styles.orbHolder, isToday && styles.orbToday]}>
                    <MoodOrb id={d.dominant} size={26} />
                  </View>
                  <Text style={[styles.weekLabel, isToday && { color: colors.text }]}>
                    {new Date(d.start).toLocaleDateString('en-AU', { weekday: 'narrow' })}
                  </Text>
                </View>
              );
            })}
          </View>
        </GlassCard>
      </Animated.View>

      {/* mood line */}
      <Animated.View entering={FadeInDown.delay(240).duration(450)}>
        <GlassCard style={styles.block}>
          <SectionTitle>how your days felt</SectionTitle>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ justifyContent: 'space-between', height: chartH, width: 34, marginRight: 8 }}>
              <Text style={styles.axis}>great</Text>
              <Text style={styles.axis}>okay</Text>
              <Text style={styles.axis}>rough</Text>
            </View>
            <Svg width={chartW} height={chartH}>
              <Defs>
                <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.lilac} stopOpacity="0.35" />
                  <Stop offset="1" stopColor={colors.lilac} stopOpacity="0" />
                </LinearGradient>
                <LinearGradient id="stroke" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFD36E" />
                  <Stop offset="0.5" stopColor={colors.lilac} />
                  <Stop offset="1" stopColor="#6FA9FF" />
                </LinearGradient>
              </Defs>
              <Line x1={0} x2={chartW} y1={chartH / 2} y2={chartH / 2} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 6" />
              {area ? <Path d={area} fill="url(#fill)" /> : null}
              {pts.length > 1 && <Path d={line} stroke="url(#stroke)" strokeWidth={3} fill="none" strokeLinecap="round" />}
              {pts.map((p, i) => (
                <Circle key={i} cx={p.x} cy={p.y} r={4.5} fill={p.id ? EMOTIONS[p.id].color : colors.subtleText} stroke="#1A1438" strokeWidth={2} />
              ))}
            </Svg>
          </View>
          <View style={styles.axisRow}>
            <Text style={styles.axis}>2 weeks ago</Text>
            <Text style={styles.axis}>today</Text>
          </View>
        </GlassCard>
      </Animated.View>

      {/* feelings breakdown */}
      {data.feelings.length > 0 && (
        <Animated.View entering={FadeInDown.delay(320).duration(450)}>
          <GlassCard style={styles.block}>
            <SectionTitle>what you felt most</SectionTitle>
            {data.feelings.slice(0, 6).map(([id, n]) => (
              <View key={id} style={styles.barRow}>
                <MoodOrb id={id} size={12} />
                <Text style={styles.barName}>{EMOTIONS[id].label}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${(n / maxFeel) * 100}%`, backgroundColor: EMOTIONS[id].color }]} />
                </View>
                <Text style={styles.barCount}>{n}</Text>
              </View>
            ))}
          </GlassCard>
        </Animated.View>
      )}

      {/* topics */}
      {data.topics.length > 0 && (
        <Animated.View entering={FadeInDown.delay(400).duration(450)}>
          <GlassCard style={styles.block}>
            <SectionTitle>what's been on your mind</SectionTitle>
            {data.topics.map(({ topic, n, feel }) => (
              <TopicRow key={topic} topic={topic} n={n} feel={feel} />
            ))}
          </GlassCard>
        </Animated.View>
      )}

      <Pressable onPress={hasSamples ? removeSamples : addSampleWeek} style={{ alignSelf: 'center', marginTop: 18 }} hitSlop={8}>
        <Text style={styles.linkText}>{hasSamples ? 'remove the sample entries' : 'add a sample two weeks'}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Stat({ value, label, small = false }: { value: string; label: string; small?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, small && { fontSize: 19, lineHeight: 30 }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function TopicRow({ topic, n, feel }: { topic: TopicId; n: number; feel: EmotionId }) {
  return (
    <View style={styles.topicRow}>
      <Text style={styles.topicName}>{TOPIC_LABELS[topic]}</Text>
      <Text style={styles.topicMeta}>
        {n}× · mostly <Text style={{ color: EMOTIONS[feel].color, fontFamily: fonts.bodySemi }}>{EMOTIONS[feel].label}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, paddingHorizontal: 20 },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 36, letterSpacing: -0.5 },
  subtitle: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, marginTop: 2, marginBottom: 18 },
  takeCard: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 16 },
  cardLabel: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 11.5, letterSpacing: 1.3, textTransform: 'uppercase', marginBottom: 6 },
  takeText: { color: colors.text, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 12 },
  statValue: { color: colors.text, fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  statLabel: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 2 },
  block: { marginTop: 12 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 8 },
  orbHolder: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  orbToday: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  weekLabel: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12 },
  axis: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 10.5 },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingLeft: 42 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 11 },
  barName: { width: 72, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 13.5 },
  barTrack: { flex: 1, height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' },
  barFill: { height: 9, borderRadius: 5 },
  barCount: { width: 20, textAlign: 'right', color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12.5 },
  topicRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  topicName: { color: colors.text, fontFamily: fonts.bodySemi, fontSize: 14.5 },
  topicMeta: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 13 },
  emptyTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 24, marginTop: 4 },
  emptyBody: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, textAlign: 'center', maxWidth: 270, marginTop: 6 },
  primaryBtn: { marginTop: 22, backgroundColor: colors.accent, paddingHorizontal: 26, paddingVertical: 14, borderRadius: radius.pill },
  primaryBtnText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 15 },
  linkText: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: 16, textDecorationLine: 'underline' },
});
