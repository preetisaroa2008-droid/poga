// PlansScreen.tsx
// Everything important you've mentioned to Poga: exams, shifts, appointments,
// "I have to finish my essay". Poga adds them while you talk. Tick them off,
// turn on reminders, and Poga asks how they went afterwards.

import * as Haptics from 'expo-haptics';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { GlassCard, MoodChip } from '../components/Common';
import { CloseIcon } from '../components/Icons';
import Poga from '../components/Poga';
import { followUpTime, Plan, usePlans, whenLabel } from '../logic/plans';
import { downloadIcs, openGoogleCalendar } from '../logic/calendar';
import { confirmAction, tellUser } from '../logic/confirm';
import { askForNotifications, cancelReminders, scheduleReminders } from '../logic/reminders';
import { colors, fonts, radius } from '../theme';

const DAY = 24 * 60 * 60 * 1000;

export default function PlansScreen({ onTalk }: { onTalk: () => void }) {
  const insets = useSafeAreaInsets();
  const { plans, updatePlan, deletePlan } = usePlans();
  const now = Date.now();

  const open = plans.filter((p) => p.status === 'open');
  const askAbout = open.filter((p) => followUpTime(p) <= now);
  const upcoming = open.filter((p) => followUpTime(p) > now);
  const finished = plans
    .filter((p) => p.status !== 'open' && now - (p.when ?? p.createdAt) < 14 * DAY)
    .reverse();

  async function toggleDone(p: Plan) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (p.status === 'open') {
      updatePlan(p.id, { status: 'done', followedUp: true });
      cancelReminders(p);
    } else {
      updatePlan(p.id, { status: 'open', followedUp: false });
    }
  }

  async function toggleRemind(p: Plan) {
    Haptics.selectionAsync().catch(() => {});
    // In a web browser Poga can't send reminders, so the bell adds the plan
    // to your calendar instead (Apple Calendar on iPhones, Google elsewhere).
    if (Platform.OS === 'web') {
      const apple = typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
      if (apple) downloadIcs(p);
      else openGoogleCalendar(p);
      return;
    }
    if (p.remind) {
      cancelReminders(p);
      updatePlan(p.id, { remind: false, notificationIds: [] });
      return;
    }
    if (!(await askForNotifications())) {
      tellUser('Notifications are off', 'To get reminders, turn on notifications for this app in Settings.');
      return;
    }
    const ids = await scheduleReminders(p);
    updatePlan(p.id, { remind: true, notificationIds: ids });
  }

  function remove(p: Plan) {
    confirmAction('Remove this plan?', p.title, 'Remove', () => {
      cancelReminders(p);
      deletePlan(p.id);
    }, 'Keep');
  }

  const card = (p: Plan, i: number) => (
    <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 6) * 50).duration(400)} layout={Layout.springify()}>
      <PlanCard plan={p} onToggle={() => toggleDone(p)} onRemind={() => toggleRemind(p)} onRemove={() => remove(p)} />
    </Animated.View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 130, paddingHorizontal: 20 }}>
      <Text style={styles.title}>Plans</Text>
      <Text style={styles.subtitle}>
        {plans.length === 0 ? 'the important stuff you mention to poga' : `${open.length} coming up or to do`}
      </Text>

      {plans.length === 0 && (
        <View style={styles.empty}>
          <Poga mood="thinking" size={120} />
          <Text style={styles.emptyTitle}>nothing yet</Text>
          <Text style={styles.emptyText}>
            just mention things while you talk, like "i've got an exam tomorrow at 9" or "i need to finish my essay by friday". i'll
            put them here, remind you, and ask how it went.
          </Text>
          <Pressable onPress={onTalk} style={styles.emptyBtn}>
            <Text style={styles.emptyBtnText}>talk to poga</Text>
          </Pressable>
        </View>
      )}

      {askAbout.length > 0 && (
        <>
          <Text style={styles.section}>how did it go?</Text>
          <Pressable onPress={onTalk}>
            <Text style={styles.sectionHint}>tell poga about it ›</Text>
          </Pressable>
          {askAbout.map(card)}
        </>
      )}
      {upcoming.length > 0 && (
        <>
          <Text style={styles.section}>coming up</Text>
          {upcoming.map(card)}
        </>
      )}
      {finished.length > 0 && (
        <>
          <Text style={styles.section}>done</Text>
          {finished.map(card)}
        </>
      )}
    </ScrollView>
  );
}

function PlanCard({ plan, onToggle, onRemind, onRemove }: { plan: Plan; onToggle: () => void; onRemind: () => void; onRemove: () => void }) {
  const done = plan.status === 'done';
  const missed = plan.status === 'missed';
  return (
    <GlassCard style={[styles.card, (done || missed) && { opacity: 0.6 }]}>
      <Pressable onPress={onToggle} hitSlop={10} style={[styles.check, done && styles.checkOn]} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`Done: ${plan.title}`}>
        {done && (
          <Svg width={14} height={14} viewBox="0 0 24 24">
            <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#1E1236" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        )}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[styles.planTitle, done && styles.struck]}>{plan.title}</Text>
        <Text style={styles.when}>
          {missed ? 'didn’t happen · ' : ''}
          {whenLabel(plan)}
        </Text>
        <View style={styles.feelRow}>
          <Text style={styles.feelLabel}>felt</Text>
          <MoodChip id={plan.feelingBefore} small />
          {plan.feelingAfter && (
            <>
              <Text style={styles.feelLabel}>→</Text>
              <MoodChip id={plan.feelingAfter} small />
            </>
          )}
        </View>
      </View>
      <View style={styles.actions}>
        {plan.status === 'open' && (
          <Pressable onPress={onRemind} hitSlop={8} style={[styles.bell, plan.remind && styles.bellOn]} accessibilityLabel={plan.remind ? 'Turn off reminder' : 'Remind me'}>
            <BellIcon on={plan.remind} />
          </Pressable>
        )}
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="Remove plan">
          <CloseIcon size={16} color={colors.faintText} />
        </Pressable>
      </View>
    </GlassCard>
  );
}

function BellIcon({ on }: { on: boolean }) {
  const c = on ? '#1E1236' : colors.subtleText;
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z" stroke={c} strokeWidth={2} strokeLinejoin="round" fill={on ? c : 'none'} />
      <Path d="M10 21h4" stroke={c} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 36, letterSpacing: -0.5 },
  subtitle: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, marginTop: 2, marginBottom: 6 },
  section: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 22, marginBottom: 8 },
  sectionHint: { color: colors.accent, fontFamily: fonts.bodyMedium, fontSize: 13.5, marginTop: -4, marginBottom: 10 },
  card: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', padding: 16, marginBottom: 10 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.lilac, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkOn: { backgroundColor: colors.lilac },
  planTitle: { color: colors.text, fontFamily: fonts.bodySemi, fontSize: 16.5 },
  struck: { textDecorationLine: 'line-through' },
  when: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 13.5, marginTop: 3 },
  feelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  feelLabel: { color: colors.faintText, fontFamily: fonts.body, fontSize: 12.5 },
  actions: { alignItems: 'center', gap: 14 },
  bell: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  bellOn: { backgroundColor: colors.accent },
  empty: { alignItems: 'center', marginTop: 30, paddingHorizontal: 10 },
  emptyTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 22, marginTop: 4 },
  emptyText: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 8 },
  emptyBtn: { marginTop: 18, backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 22 },
  emptyBtnText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 15 },
});
