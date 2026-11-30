// InstallHint.tsx
// On an iPhone in Safari, a small one-time tip: "add Poga to your home
// screen" so it opens full screen like a real app. Hidden everywhere else.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { colors, fonts, radius } from '../theme';
import { CloseIcon } from './Icons';

const KEY = 'poga.installHint.v1';

function isIphoneSafariTab(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ios = /iPhone|iPod/.test(navigator.userAgent);
  const standalone = (navigator as unknown as { standalone?: boolean }).standalone || window.matchMedia?.('(display-mode: standalone)').matches;
  return ios && !standalone;
}

export default function InstallHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isIphoneSafariTab()) return;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) setTimeout(() => setShow(true), 4000);
      })
      .catch(() => {});
  }, []);

  if (!show) return null;
  const close = () => {
    setShow(false);
    AsyncStorage.setItem(KEY, 'seen').catch(() => {});
  };

  return (
    <Animated.View entering={FadeInDown.duration(400)} exiting={FadeOut} style={styles.wrap} pointerEvents="box-none">
      <View style={styles.card}>
        <Text style={styles.text}>
          Make Poga feel like an app: tap <Text style={styles.bold}>Share</Text>, then <Text style={styles.bold}>Add to Home Screen</Text>.
        </Text>
        <Pressable onPress={close} hitSlop={10} accessibilityLabel="Close tip">
          <CloseIcon size={16} color={colors.subtleText} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, top: 58 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#2A2152', borderRadius: radius.card, borderWidth: 1, borderColor: colors.cardBorder, paddingVertical: 12, paddingHorizontal: 16 },
  text: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  bold: { fontFamily: fonts.bodyBold },
});
