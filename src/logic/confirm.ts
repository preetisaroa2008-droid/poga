// confirm.ts
// "Are you sure?" pop-ups that work on phones and in a web browser.
// (React Native's Alert does nothing on the web, so we use the browser's own.)

import { Alert, Platform } from 'react-native';

export function confirmAction(title: string, message: string, yesLabel: string, onYes: () => void, noLabel = 'Cancel') {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: noLabel, style: 'cancel' },
    { text: yesLabel, style: 'destructive', onPress: onYes },
  ]);
}

export function tellUser(title: string, message: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}
