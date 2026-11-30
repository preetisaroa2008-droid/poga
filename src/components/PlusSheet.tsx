// PlusSheet.tsx
// "Poga Plus, coming soon". There's no payment yet: this panel is how we find
// out who would pay, and how much feels fair. Every tap is counted (on the
// phone, and in Supabase when the cloud is set up) so we can decide when
// it's worth building real subscriptions.

import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sendPlusInterest } from '../logic/pogaCloud';
import { FREE_TALKS_PER_DAY, useUsage } from '../logic/usage';
import { colors, fonts, radius } from '../theme';
import { CloseIcon } from './Icons';
import Poga from './Poga';

// Where the person opened it from, so we know which button works best.
export type PlusSource = 'limit' | 'talk_badge' | 'moods';

const PERKS = [
  'Talk as much as you want, every day',
  'Poga remembers months, not weeks, and spots bigger patterns',
  'A weekly recap of your moods and wins',
  "Poga's most natural voice",
];

const PRICES = ['A$3.99', 'A$6.99', 'A$9.99'];
const NOT_FOR_ME = "I wouldn't pay";

type Props = { visible: boolean; source: PlusSource; onClose: () => void };

export default function PlusSheet({ visible, source, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { plus, setPlus } = useUsage();
  const [picked, setPicked] = useState<string | null>(plus?.price ?? null);

  // Opening the panel is itself the "tap" we want to count.
  useEffect(() => {
    if (!visible) return;
    sendPlusInterest(source);
    if (!plus) setPlus({ tappedAt: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pick = (price: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPicked(price);
    setPlus({ tappedAt: plus?.tappedAt ?? Date.now(), price });
    sendPlusInterest(source, price);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>COMING SOON</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityLabel="Close">
            <CloseIcon size={18} color={colors.subtleText} />
          </Pressable>
        </View>

        <View style={styles.titleRow}>
          <Poga mood={picked && picked !== NOT_FOR_ME ? 'happy' : 'idle'} size={64} />
          <Text style={styles.title}>Poga Plus</Text>
        </View>
        <Text style={styles.body}>
          Free Poga gives you {FREE_TALKS_PER_DAY} talks a day, and that's staying. Plus is for when you want more of me.
        </Text>

        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p} style={styles.perk}>
              <View style={styles.dot} />
              <Text style={styles.perkText}>{p}</Text>
            </View>
          ))}
        </View>

        {picked ? (
          <Animated.View entering={FadeIn.duration(300)} style={styles.thanks}>
            <Text style={styles.thanksTitle}>{picked === NOT_FOR_ME ? 'fair enough, thanks for being honest' : "you're on the early list"}</Text>
            <Text style={styles.thanksText}>
              {picked === NOT_FOR_ME
                ? 'free Poga is staying. this helps us a lot.'
                : "no payment now. when Plus is ready, you'll be one of the first to try it."}
            </Text>
            <Pressable onPress={() => setPicked(null)} hitSlop={8}>
              <Text style={styles.change}>change my answer</Text>
            </Pressable>
          </Animated.View>
        ) : (
          <>
            <Text style={styles.ask}>What would feel fair per month?</Text>
            <View style={styles.prices}>
              {PRICES.map((p) => (
                <Pressable key={p} onPress={() => pick(p)} style={({ pressed }) => [{ flex: 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]} accessibilityRole="button">
                  <LinearGradient colors={[colors.accent, colors.accentDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.price}>
                    <Text style={styles.priceText}>{p}</Text>
                  </LinearGradient>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => pick(NOT_FOR_ME)} style={styles.notForMe} accessibilityRole="button">
              <Text style={styles.notForMeText}>{NOT_FOR_ME}</Text>
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,3,15,0.6)' },
  sheet: { backgroundColor: '#1B1538', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 10, borderTopWidth: 1, borderColor: colors.cardBorder },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { backgroundColor: 'rgba(185,163,255,0.16)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  badgeText: { color: colors.lilac, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.4 },
  close: { padding: 6, borderRadius: 20, backgroundColor: colors.card },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 30 },
  body: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, marginTop: 2 },
  perks: { gap: 10, backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 20, padding: 16, marginTop: 14 },
  perk: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent, marginTop: 7 },
  perkText: { flex: 1, color: colors.text, fontFamily: fonts.bodyMedium, fontSize: 14.5, lineHeight: 21 },
  ask: { color: colors.text, fontFamily: fonts.bodySemi, fontSize: 15, marginTop: 18, marginBottom: 10 },
  prices: { flexDirection: 'row', gap: 10 },
  price: { borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center' },
  priceText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 15 },
  notForMe: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  notForMeText: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 14 },
  thanks: { alignItems: 'center', marginTop: 18, gap: 6 },
  thanksTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 20, textAlign: 'center' },
  thanksText: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  change: { color: colors.faintText, fontFamily: fonts.bodyMedium, fontSize: 13, marginTop: 6 },
});
