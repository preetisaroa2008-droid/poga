// WelcomeScreen.tsx
// The first thing a new person sees. Poga says hi, explains in three lines
// what it is (an AI friend and journal, not a therapist), and asks the person
// to confirm they're 18 or older. Poga is 18+ for now: Australia's online
// safety codes need age checks for companion chatbots used by under-18s.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Poga from '../components/Poga';
import SupportSheet from '../components/SupportSheet';
import { PRIVACY_URL } from '../logic/links';
import { colors, fonts, radius } from '../theme';

const WELCOME_KEY = 'poga.welcome.v1';

// True if this person has already said they're 18+ on this phone.
export async function hasSeenWelcome(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(WELCOME_KEY)) === 'adult';
  } catch {
    return false;
  }
}

export default function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [under18, setUnder18] = useState(false);
  const [support, setSupport] = useState(false);

  const confirm = async () => {
    try {
      await AsyncStorage.setItem(WELCOME_KEY, 'adult');
    } catch {}
    onDone();
  };

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeIn.duration(600)} style={styles.poga}>
        <Poga mood={under18 ? 'caring' : 'happy'} size={140} />
      </Animated.View>

      {under18 ? (
        <Animated.View entering={FadeInDown.duration(400)} style={styles.body}>
          <Text style={styles.title}>Poga is 18+ for now</Text>
          <Text style={styles.text}>
            I'm still being built, and right now I'm only for adults. Come back when you're 18 and I'll be here.
          </Text>
          <Text style={styles.text}>If you're going through something, talking to someone you trust really helps.</Text>
          <Pressable onPress={() => setSupport(true)} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>See support lines</Text>
          </Pressable>
          <Pressable onPress={() => setUnder18(false)} hitSlop={10} accessibilityRole="button">
            <Text style={styles.link}>Go back</Text>
          </Pressable>
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.body}>
          <Text style={styles.title}>hey, i'm Poga</Text>
          <Text style={styles.lead}>Talk to me at the end of the day. I'll remember, spot your patterns, and keep you honest.</Text>

          <View style={styles.points}>
            <Point text="I'm an AI friend and journal. I'm not a therapist, and I can get things wrong." />
            <Point text="Your journal is saved on this phone, not on our servers." />
            <Point text="If you're ever not safe, I'll point you to real people who can help." />
          </View>

          <Pressable onPress={confirm} accessibilityRole="button" accessibilityLabel="I'm 18 or older, let's go">
            <LinearGradient colors={[colors.accent, colors.accentDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.primary}>
              <Text style={styles.primaryText}>I'm 18 or older, let's go</Text>
            </LinearGradient>
          </Pressable>
          <Pressable onPress={() => setUnder18(true)} hitSlop={10} accessibilityRole="button">
            <Text style={styles.link}>I'm under 18</Text>
          </Pressable>
          <Text style={styles.legal}>
            By continuing you agree to Poga's{' '}
            <Text style={styles.legalLink} onPress={() => Linking.openURL(PRIVACY_URL)}>
              privacy policy
            </Text>
            . When you talk, your words are sent securely to our AI to write Poga's reply.
          </Text>
        </Animated.View>
      )}

      <SupportSheet visible={support} urgent={false} onClose={() => setSupport(false)} />
    </ScrollView>
  );
}

function Point({ text }: { text: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.dot} />
      <Text style={styles.pointText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 26, justifyContent: 'center' },
  poga: { alignItems: 'center', marginBottom: 10 },
  body: { gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 34, color: colors.text, textAlign: 'center' },
  lead: { fontFamily: fonts.body, fontSize: 16.5, lineHeight: 24, color: colors.subtleText, textAlign: 'center', marginBottom: 6 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.subtleText, textAlign: 'center' },
  points: { gap: 12, backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: radius.card, padding: 18, marginBottom: 8 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 7, backgroundColor: colors.lilac, marginTop: 8 },
  pointText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: colors.text },
  primary: { borderRadius: radius.pill, paddingVertical: 17, alignItems: 'center' },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16.5, color: '#1E1236' },
  secondary: { borderRadius: radius.pill, paddingVertical: 15, alignItems: 'center', backgroundColor: colors.cardStrong },
  secondaryText: { fontFamily: fonts.bodySemi, fontSize: 15.5, color: colors.text },
  legal: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faintText, textAlign: 'center', marginTop: 4 },
  legalLink: { color: colors.subtleText, fontFamily: fonts.bodySemi, textDecorationLine: 'underline' },
  link: { fontFamily: fonts.bodyMedium, fontSize: 14.5, color: colors.faintText, textAlign: 'center', paddingVertical: 6 },
});
