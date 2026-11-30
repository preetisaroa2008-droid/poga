// App.tsx
// The "front door" of Poga. It loads the fonts and your saved journal,
// draws the night sky, and switches between the three tabs:
// Talk (speak to Poga), Plans (things you mentioned), Journal (look back)
// and Moods (your patterns).

// Each font is imported on its own so only the ones we use end up in the app.
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import InstallHint from './src/components/InstallHint';
import NightSky from './src/components/NightSky';
import TabBar, { Tab } from './src/components/TabBar';
import { JournalProvider, useJournal } from './src/logic/journal';
import { PlansProvider } from './src/logic/plans';
import { UsageProvider } from './src/logic/usage';
import JournalScreen from './src/screens/JournalScreen';
import MoodsScreen from './src/screens/MoodsScreen';
import PlansScreen from './src/screens/PlansScreen';
import TalkScreen from './src/screens/TalkScreen';
import WelcomeScreen, { hasSeenWelcome } from './src/screens/WelcomeScreen';

// Keep the splash screen up until the fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_400Regular_Italic,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  return (
    <SafeAreaProvider>
      <JournalProvider>
        <PlansProvider>
        <UsageProvider>
        <View style={{ flex: 1, backgroundColor: '#0B0920' }}>
          <NightSky />
          {/* On a laptop the website stays phone-shaped in the middle of the screen. */}
          <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 480 : undefined, alignSelf: 'center' }}>
            {fontsLoaded && <Screens />}
          </View>
        </View>
        <StatusBar style="light" />
        </UsageProvider>
        </PlansProvider>
      </JournalProvider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const { loaded } = useJournal();
  const [tab, setTab] = useState<Tab>('talk');
  const insets = useSafeAreaInsets();
  const [welcomed, setWelcomed] = useState<boolean | null>(null); // null = still checking

  useEffect(() => {
    hasSeenWelcome().then(setWelcomed);
  }, []);
  useEffect(() => {
    if (loaded && welcomed !== null) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, welcomed]);
  if (!loaded || welcomed === null) return null;

  // First launch: say hi and check they're 18+.
  if (!welcomed) return <WelcomeScreen onDone={() => setWelcomed(true)} />;

  return (
    <View style={{ flex: 1 }}>
      {/* Talk stays mounted so Poga keeps its mood when you switch tabs. */}
      <View style={{ flex: 1, display: tab === 'talk' ? 'flex' : 'none', paddingBottom: 64 + Math.max(insets.bottom, 12) }}>
        <TalkScreen onOpenJournal={() => setTab('journal')} />
      </View>
      {tab === 'plans' && (
        <Animated.View entering={FadeIn.duration(250)} style={{ flex: 1 }}>
          <PlansScreen onTalk={() => setTab('talk')} />
        </Animated.View>
      )}
      {tab === 'journal' && (
        <Animated.View entering={FadeIn.duration(250)} style={{ flex: 1 }}>
          <JournalScreen onTalk={() => setTab('talk')} />
        </Animated.View>
      )}
      {tab === 'moods' && (
        <Animated.View entering={FadeIn.duration(250)} style={{ flex: 1 }}>
          <MoodsScreen onTalk={() => setTab('talk')} />
        </Animated.View>
      )}
      <TabBar tab={tab} onChange={setTab} />
      <InstallHint />
    </View>
  );
}
