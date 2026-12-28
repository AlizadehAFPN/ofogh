import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Touch feedback on phones; never throws, and does nothing on the web. */
function run(effect: () => Promise<void>) {
  if (Platform.OS !== 'web') effect().catch(() => {});
}

export const haptics = {
  tap: () => run(() => Haptics.selectionAsync()),
  step: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  refuse: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
