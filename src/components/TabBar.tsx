// TabBar.tsx
// The floating frosted bar at the bottom: Talk, Plans, Journal, Moods.

import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme';
import { JournalTabIcon, MoodsTabIcon, PlansTabIcon, TalkTabIcon } from './Icons';

export type Tab = 'talk' | 'plans' | 'journal' | 'moods';

const TABS: { id: Tab; label: string; Icon: typeof TalkTabIcon }[] = [
  { id: 'talk', label: 'Talk', Icon: TalkTabIcon },
  { id: 'plans', label: 'Plans', Icon: PlansTabIcon },
  { id: 'journal', label: 'Journal', Icon: JournalTabIcon },
  { id: 'moods', label: 'Moods', Icon: MoodsTabIcon },
];

export default function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {Platform.OS === 'ios' && <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
        {TABS.map(({ id, label, Icon }) => {
          const on = id === tab;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              onPress={() => {
                if (!on) Haptics.selectionAsync().catch(() => {});
                onChange(id);
              }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Icon size={21} color={on ? '#1E1236' : colors.subtleText} />
              {on && <Text style={styles.label}>{label}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    gap: 6,
    padding: 6,
    borderRadius: 30,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(30,22,60,0.55)' : 'rgba(30,22,60,0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 46, paddingHorizontal: 16, borderRadius: 23 },
  tabOn: { backgroundColor: '#F1EBFF', paddingHorizontal: 18 },
  label: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 14 },
});
