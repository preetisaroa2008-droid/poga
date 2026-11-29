// reminders.ts
// Phone notifications for your plans: one before it ("exam at 9, you've
// got this"), and one after it ("how did the exam go?") so Poga can check in.
// These are local notifications: they're set up on the phone itself, so no
// server or account is needed, and they work in Expo Go too.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { followUpTime, Plan, startOfDayMs, whenLabel } from './plans';

const HOUR = 60 * 60 * 1000;

// Show Poga's notifications even while the app is open.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function askForNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

async function at(date: number, body: string): Promise<string | null> {
  if (date <= Date.now() + 30 * 1000) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: 'Poga', body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch {
    return null;
  }
}

// Set up the "before" and "after" notifications for a plan. Returns their ids.
export async function scheduleReminders(plan: Plan): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  const ids: (string | null)[] = [];
  const name = plan.title.toLowerCase();

  if (plan.when !== null) {
    const before = plan.allDay ? startOfDayMs(plan.when) + 8.5 * HOUR : plan.when - HOUR;
    const soon = plan.allDay ? 'today' : `at ${whenLabel(plan).split(' · ')[1]}`;
    ids.push(await at(before, `${name} ${soon}. you've got this.`));
  } else {
    // a to-do with no date: a nudge tomorrow morning
    ids.push(await at(startOfDayMs(Date.now()) + 24 * HOUR + 9 * HOUR, `little reminder: ${name}. one small step today?`));
  }
  ids.push(await at(followUpTime(plan), `how did ${name} go? come tell me.`));
  return ids.filter((x): x is string => !!x);
}

export async function cancelReminders(plan: Plan) {
  if (Platform.OS === 'web' || !plan.notificationIds) return;
  for (const id of plan.notificationIds) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {}
  }
}
