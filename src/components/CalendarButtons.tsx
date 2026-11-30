// CalendarButtons.tsx
// Two small buttons under a plan: add it to Google Calendar or Apple Calendar.

import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { canDownloadIcs, downloadIcs, openGoogleCalendar } from '../logic/calendar';
import { Plan } from '../logic/plans';
import { colors, fonts, radius } from '../theme';

export default function CalendarButtons({ plans }: { plans: Plan[] }) {
  if (!plans.length) return null;
  const tap = (fn: (p: Plan) => void) => () => {
    Haptics.selectionAsync().catch(() => {});
    plans.forEach(fn);
  };
  return (
    <View style={styles.row}>
      <Pressable onPress={tap(openGoogleCalendar)} style={styles.btn} accessibilityRole="button">
        <Text style={styles.text}>+ Google Calendar</Text>
      </Pressable>
      {canDownloadIcs && (
        <Pressable onPress={tap(downloadIcs)} style={styles.btn} accessibilityRole="button">
          <Text style={styles.text}>+ Apple Calendar</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  btn: { borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.cardStrong },
  text: { color: colors.text, fontFamily: fonts.bodySemi, fontSize: 13 },
});
