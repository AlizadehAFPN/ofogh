/** Reminders on a phone: the system shows them, nothing leaves the device. Off until switched on. */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useSettings } from '@/data/settings';
import { useData } from '@/data/store';

import { planReminders } from './plan';

export const canRemind = true;

const CHANNEL = 'deadlines';
/** Loaded only once reminders are used. */
const load = () => import('expo-notifications');

/**
 * Android sorts notifications into channels, each with its own switch in the phone's settings.
 * Expo Go cannot make one (it fails even to list them); reminders then go out on the general one.
 */
async function channel(): Promise<{ channelId?: string }> {
  if (Platform.OS !== 'android') return {};
  const Notifications = await load();
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'مهلت کارها', importance: Notifications.AndroidImportance.DEFAULT });
    return { channelId: CHANNEL };
  } catch {
    return {};
  }
}

/** Asks the system for permission; false when it was refused. */
export async function allowReminders(): Promise<boolean> {
  const Notifications = await load();
  // Before the question: Android may not ask it for an app without a channel.
  await channel();
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

let last = '';

async function schedule(on: boolean): Promise<void> {
  const plan = on ? planReminders(useData.getState().tasks, Date.now()) : [];
  const key = JSON.stringify(plan);
  if (key === last) return;
  last = key;
  const Notifications = await load();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.length === 0) return;
  const target = await channel();
  for (const { taskId, at, title, body } of plan) {
    // A newer plan has taken over.
    if (last !== key) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { taskId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, ...target },
    });
  }
}

/** Keeps the waiting notifications in step with the tasks, and opens the task of one that is touched. */
export function useReminders(): void {
  const on = useSettings((s) => s.reminders);
  const ready = useData((s) => s.ready);
  const tasks = useData((s) => s.tasks);

  useEffect(() => {
    if (!ready || (!on && last === '')) return;
    const timer = setTimeout(() => {
      schedule(on).catch((e: unknown) => {
        last = '';
        console.warn('Could not schedule reminders:', e);
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [on, ready, tasks]);

  useEffect(() => {
    if (!on || !ready) return;
    let stopped = false;
    let remove = () => {};
    void load().then((Notifications) => {
      if (stopped) return;
      const open = (response: import('expo-notifications').NotificationResponse | null) => {
        const id = response?.notification.request.content.data?.taskId;
        if (typeof id === 'string' && useData.getState().tasks.some((t) => t.id === id)) router.push({ pathname: '/task/[id]', params: { id } });
      };
      // The one that started the app, if any.
      open(Notifications.getLastNotificationResponse());
      Notifications.clearLastNotificationResponse();
      const subscription = Notifications.addNotificationResponseReceivedListener(open);
      remove = () => subscription.remove();
    });
    return () => {
      stopped = true;
      remove();
    };
  }, [on, ready]);
}
