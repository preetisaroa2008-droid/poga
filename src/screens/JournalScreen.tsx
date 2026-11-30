// JournalScreen.tsx
// Everything you've told Poga, newest first, grouped by day.
// Tap an entry to read it in full, with how you felt and what Poga said.

import { useMemo, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { Alert, Linking, Modal, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, MoodChip, MoodOrb } from '../components/Common';
import { CloseIcon } from '../components/Icons';
import Poga from '../components/Poga';
import { EMOTIONS, TOPIC_LABELS } from '../logic/emotions';
import { JournalEntry, useJournal } from '../logic/journal';
import { PRIVACY_URL } from '../logic/links';
import { usePlans } from '../logic/plans';
import { useUsage } from '../logic/usage';
import { startOfDay } from '../logic/pogaVoice';
import { colors, fonts, radius } from '../theme';

const DAY = 24 * 60 * 60 * 1000;

function dayTitle(time: number): string {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(time)) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return new Date(time).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' });
}

export function timeLabel(time: number): string {
  return new Date(time).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(' ', '');
}

export default function JournalScreen({ onTalk }: { onTalk: () => void }) {
  const insets = useSafeAreaInsets();
  const { entries, addSampleWeek } = useJournal();
  const [open, setOpen] = useState<JournalEntry | null>(null);

  const sections = useMemo(() => {
    const map = new Map<number, JournalEntry[]>();
    entries.forEach((e) => {
      const key = startOfDay(e.createdAt);
      map.set(key, [...(map.get(key) ?? []), e]);
    });
    return [...map.entries()].map(([key, data]) => ({ title: dayTitle(key), key: String(key), data }));
  }, [entries]);

  const first = entries[entries.length - 1];

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 130, paddingHorizontal: 20 }}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={{ marginBottom: 10 }}>
            <Text style={styles.title}>Journal</Text>
            <Text style={styles.subtitle}>
              {entries.length === 0
                ? 'everything you tell poga lands here'
                : `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} since ${new Date(first.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}`}
            </Text>
          </View>
        }
        ListEmptyComponent={<EmptyJournal onTalk={onTalk} onSample={addSampleWeek} />}
        ListFooterComponent={<PrivacyFooter />}
        renderSectionHeader={({ section }) => <Text style={styles.dayTitle}>{section.title}</Text>}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 50).duration(400)}>
            <EntryCard entry={item} onPress={() => setOpen(item)} />
          </Animated.View>
        )}
      />
      <EntrySheet entry={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function EntryCard({ entry, onPress }: { entry: JournalEntry; onPress: () => void }) {
  const color = EMOTIONS[entry.primary].color;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={styles.entry}>
        <View style={[styles.entryBar, { backgroundColor: color }]} />
        <View style={{ flex: 1 }}>
          <View style={styles.entryTop}>
            <MoodOrb id={entry.primary} size={12} />
            <Text style={styles.entryTime}>
              {timeLabel(entry.createdAt)} · {entry.spoken ? 'spoken' : 'typed'}
            </Text>
            {entry.sample && <Text style={styles.sampleTag}>sample</Text>}
          </View>
          <Text style={styles.entryText} numberOfLines={3}>
            “{entry.text}”
          </Text>
          <View style={styles.chips}>
            {entry.emotions.filter((e) => e.id !== 'neutral').map((e) => (
              <MoodChip key={e.id} id={e.id} small />
            ))}
            {entry.topics.slice(0, 2).map((t) => (
              <View key={t} style={styles.topic}>
                <Text style={styles.topicText}>{TOPIC_LABELS[t]}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.pogaSaid} numberOfLines={2}>
            <Text style={{ fontFamily: fonts.bodyBold, color: colors.lilac }}>poga · </Text>
            {entry.pogaLine}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function EntrySheet({ entry, onClose }: { entry: JournalEntry | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { deleteEntry } = useJournal();
  if (!entry) return null;

  const confirmDelete = () =>
    Alert.alert('Delete this entry?', 'It will be gone from your journal and your mood history.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteEntry(entry.id);
          onClose();
        },
      },
    ]);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
        <View style={styles.sheetTop}>
          <Text style={styles.sheetDate}>
            {dayTitle(entry.createdAt)}, {timeLabel(entry.createdAt)}
          </Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <CloseIcon size={18} color={colors.subtleText} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 22, paddingTop: 4 }}>
          <View style={{ alignItems: 'center', marginVertical: -10 }}>
            <Poga mood={entry.crisis ? 'caring' : entry.primary} size={120} />
          </View>

          <Text style={styles.fullText}>“{entry.text}”</Text>

          <GlassCard style={{ marginTop: 18 }}>
            <Text style={styles.cardLabel}>how you felt</Text>
            {entry.emotions.map((e) => (
              <View key={e.id} style={styles.feelRow}>
                <Text style={[styles.feelName, { color: EMOTIONS[e.id].color }]}>{EMOTIONS[e.id].label}</Text>
                <View style={styles.feelTrack}>
                  <View style={[styles.feelFill, { width: `${Math.max(12, Math.round(e.score * 100))}%`, backgroundColor: EMOTIONS[e.id].color }]} />
                </View>
              </View>
            ))}
            <Text style={styles.intensity}>intensity {entry.intensity} of 5</Text>
            {entry.topics.length > 0 && (
              <View style={[styles.chips, { marginTop: 12 }]}>
                {entry.topics.map((t) => (
                  <View key={t} style={styles.topic}>
                    <Text style={styles.topicText}>{TOPIC_LABELS[t]}</Text>
                  </View>
                ))}
              </View>
            )}
          </GlassCard>

          <GlassCard style={{ marginTop: 12 }}>
            <Text style={styles.cardLabel}>poga said</Text>
            <Text style={styles.pogaQuote}>{entry.pogaLine}</Text>
            {entry.pogaPattern && <Text style={styles.pogaMore}>{entry.pogaPattern}</Text>}
            {entry.pogaIdeas?.map((idea, i) => (
              <Text key={i} style={styles.pogaIdea}>
                · {idea}
              </Text>
            ))}
          </GlassCard>

          <Pressable onPress={confirmDelete} style={styles.deleteBtn}>
            <Text style={styles.deleteText}>Delete entry</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

// Privacy policy link, and a way to wipe everything Poga has saved.
function PrivacyFooter() {
  const { clearJournal } = useJournal();
  const { clearPlans } = usePlans();
  const { clearAll } = useUsage();
  const confirmWipe = () =>
    Alert.alert('Delete everything?', 'Your whole journal, moods, plans and reminders will be deleted from this phone. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete everything',
        style: 'destructive',
        onPress: () => {
          clearJournal();
          clearPlans();
          clearAll();
          Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
        },
      },
    ]);
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>Your journal is saved on this phone only.</Text>
      <View style={styles.footerRow}>
        <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8} accessibilityRole="link">
          <Text style={styles.footerLink}>Privacy policy</Text>
        </Pressable>
        <Text style={styles.footerText}>·</Text>
        <Pressable onPress={confirmWipe} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.footerLink, { color: colors.danger }]}>Delete all my data</Text>
        </Pressable>
      </View>
    </View>
  );
}

function EmptyJournal({ onTalk, onSample }: { onTalk: () => void; onSample: () => void }) {
  return (
    <View style={{ alignItems: 'center', marginTop: 30 }}>
      <Poga mood="calm" size={130} />
      <Text style={styles.emptyTitle}>nothing here yet</Text>
      <Text style={styles.emptyBody}>talk to poga about your day and it’ll show up here, with how you felt.</Text>
      <Pressable onPress={onTalk} style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>Talk to Poga</Text>
      </Pressable>
      <Pressable onPress={onSample} hitSlop={8}>
        <Text style={styles.linkText}>or fill it with a sample two weeks</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: 8, marginTop: 34 },
  footerRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  footerText: { color: colors.faintText, fontFamily: fonts.body, fontSize: 12.5 },
  footerLink: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12.5 },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 36, letterSpacing: -0.5 },
  subtitle: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, marginTop: 2 },
  dayTitle: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12.5, letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 20, marginBottom: 10 },
  entry: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    paddingLeft: 14,
    marginBottom: 10,
    overflow: 'hidden',
  },
  entryBar: { width: 3, borderRadius: 2, opacity: 0.9 },
  entryTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  entryTime: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 12.5 },
  sampleTag: { color: colors.faintText, fontFamily: fonts.bodySemi, fontSize: 10.5, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  entryText: { color: colors.text, fontFamily: fonts.displayItalic, fontSize: 17, lineHeight: 24, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  topic: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.06)' },
  topicText: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 11.5 },
  pogaSaid: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, marginTop: 10 },
  sheet: { flex: 1, backgroundColor: '#140F2C' },
  sheetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 0 },
  sheetDate: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 13 },
  closeBtn: { padding: 7, borderRadius: 20, backgroundColor: colors.card },
  fullText: { color: colors.text, fontFamily: fonts.displayItalic, fontSize: 21, lineHeight: 30, marginTop: 6 },
  cardLabel: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 11.5, letterSpacing: 1.3, textTransform: 'uppercase', marginBottom: 10 },
  feelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  feelName: { width: 78, fontFamily: fonts.bodySemi, fontSize: 13.5 },
  feelTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' },
  feelFill: { height: 8, borderRadius: 4 },
  intensity: { color: colors.faintText, fontFamily: fonts.body, fontSize: 12, marginTop: 4 },
  pogaQuote: { color: colors.text, fontFamily: fonts.display, fontSize: 18, lineHeight: 25 },
  pogaMore: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 10 },
  pogaIdea: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, marginTop: 6 },
  deleteBtn: { alignSelf: 'center', marginTop: 24, padding: 10 },
  deleteText: { color: colors.danger, fontFamily: fonts.bodySemi, fontSize: 14 },
  emptyTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 24, marginTop: 4 },
  emptyBody: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, textAlign: 'center', maxWidth: 270, marginTop: 6 },
  primaryBtn: { marginTop: 22, backgroundColor: colors.accent, paddingHorizontal: 26, paddingVertical: 14, borderRadius: radius.pill },
  primaryBtnText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 15 },
  linkText: { color: colors.subtleText, fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: 16, textDecorationLine: 'underline' },
});
