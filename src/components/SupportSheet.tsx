// SupportSheet.tsx
// The "you're not alone" panel with real helplines you can tap to call.
// It opens from the safety line, and opens by itself if Poga hears
// something that sounds like you might hurt yourself.

import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { guessRegion, HELPLINES, Region } from '../logic/safety';
import { colors, fonts, radius } from '../theme';
import { CloseIcon, PhoneIcon } from './Icons';

type Props = { visible: boolean; urgent: boolean; onClose: () => void };

export default function SupportSheet({ visible, urgent, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [region, setRegion] = useState<Region>(guessRegion());
  const info = HELPLINES[region];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <Text style={styles.title}>{urgent ? "You don't have to do this alone" : 'Real support, any time'}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.close}>
            <CloseIcon size={18} color={colors.subtleText} />
          </Pressable>
        </View>
        <Text style={styles.body}>
          {urgent
            ? "I'm an AI friend, not a crisis service. Please talk to a real person right now. These lines are free, private, and open 24/7."
            : 'Poga is an AI and can make mistakes. It is not a therapist or a crisis service. If things feel like too much, these people are trained to help, for free.'}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.regions}>
          {(Object.keys(HELPLINES) as Region[]).map((r) => (
            <Pressable key={r} onPress={() => setRegion(r)} style={[styles.region, r === region && styles.regionOn]}>
              <Text style={[styles.regionText, r === region && styles.regionTextOn]}>{HELPLINES[r].label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {info.lines.map((line) => (
          <View key={line.name} style={styles.line}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName}>{line.name}</Text>
              <Text style={styles.lineDetail}>{line.detail}</Text>
            </View>
            {line.phone && (
              <Pressable style={styles.callBtn} onPress={() => Linking.openURL(`tel:${line.phone}`)}>
                <PhoneIcon size={15} />
                <Text style={styles.callText}>{formatNumber(line.phone)}</Text>
              </Pressable>
            )}
            {!line.phone && line.sms && (
              <Pressable style={styles.callBtn} onPress={() => Linking.openURL(`sms:${line.sms}`)}>
                <Text style={styles.callText}>Text</Text>
              </Pressable>
            )}
            {line.url && (
              <Pressable style={styles.callBtn} onPress={() => Linking.openURL(line.url!)}>
                <Text style={styles.callText}>Open</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </Modal>
  );
}

function formatNumber(n: string): string {
  if (n.length === 6) return `${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4)}`;
  if (n.length === 10) return `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;
  return n;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,3,15,0.6)' },
  sheet: {
    backgroundColor: '#1B1538',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: colors.cardBorder,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, color: colors.text, fontFamily: fonts.display, fontSize: 24, lineHeight: 30 },
  close: { padding: 6, borderRadius: 20, backgroundColor: colors.card },
  body: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, marginTop: 10, marginBottom: 16 },
  regions: { gap: 8, paddingBottom: 14 },
  region: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.cardBorder },
  regionOn: { backgroundColor: colors.text, borderColor: colors.text },
  regionText: { color: colors.subtleText, fontFamily: fonts.bodySemi, fontSize: 13 },
  regionTextOn: { color: '#1E1236' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  lineName: { color: colors.text, fontFamily: fonts.bodyBold, fontSize: 15.5 },
  lineDetail: { color: colors.subtleText, fontFamily: fonts.body, fontSize: 12.5, marginTop: 2 },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFD8C4', paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill },
  callText: { color: '#1E1236', fontFamily: fonts.bodyBold, fontSize: 13.5 },
});
