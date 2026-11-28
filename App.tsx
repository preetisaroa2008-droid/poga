// App.tsx
// This is the "front door" of the app. When Poga opens, this file runs first.
// Right now it just shows the chat screen. Later we can add more screens
// here (like a calendar view or a progress view).

import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ChatScreen from './src/screens/ChatScreen';

export default function App() {
  return (
    // SafeAreaProvider helps the app avoid the phone's notch and home bar.
    <SafeAreaProvider>
      <ChatScreen />
      {/* "dark" means the clock and battery icons at the top are dark. */}
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
