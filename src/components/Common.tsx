// Common.tsx
// Small building blocks used on several screens.

import { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { EMOTIONS, EmotionId } from '../logic/emotions';
import { colors, fonts, radius } from '../theme';
import { HeartLineIcon } from './Icons';

// A frosted-glass card.
export function GlassCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// A little coloured pill with an emotion's name, like "● drained".
export function MoodChip({ id, small = false }: { id: EmotionId; small?: boolean }) {
  const e = EMOTIONS[id];
  return (
    <View style={[styles.chip, small && styles.chipSmall, { backgroundColor: e.color + '22', borderColor: e.color + '55' }]}>
      <View style={[styles.chipDot, { backgroundColor: e.color }]} />
      <Text style={[styles.chipText, small && { fontSize: 11.5 }, { color: e.color }]}>{e.label}</Text>
    </View>
  );
}

// A glowing coloured ball, used in the timeline and the week view.
export function MoodOrb({ id, size = 14, faded = false }: { id: EmotionId | null; size?: number; faded?: boolean }) {
  if (!id) {
    return <View style={{ width: size, height: size, borderRadius: size, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.14)' }} />;
  }
  const c = EMOTIONS[id].color;
  return (
    <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c, opacity: faded ? 0.5 : 1, shadowColor: c, shadowOpacity: 0.8, shadowRadius: size / 2, shadowOffset: { width: 0, height: 0 } }}>
      <View style={{ position: 'absolute', top: size * 0.16, left: size * 0.2, width: size * 0.34, height: size * 0.26, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.6)' }} />
    </View>
  );
}

// The small safety line that is always on the Talk screen.
export function SafetyLine({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.safety}>
      <HeartLineIcon size={12} color={colors.faintText} />
      <Text style={styles.safetyText}>
        Poga is an AI and can get things wrong. <Text style={styles.safetyLink}>Need real support?</Text>
      </Text>
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: 18,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipSmall: { paddingHorizontal: 9, paddingVertical: 3 },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 13 },
  safety: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  safetyText: { color: colors.faintText, fontFamily: fonts.body, fontSize: 11.5 },
  safetyLink: { color: colors.subtleText, fontFamily: fonts.bodySemi, textDecorationLine: 'underline' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 12.5, letterSpacing: 1.2, textTransform: 'uppercase' },
});
