import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Push notification bootstrap (Expo Push on native; web push is added in
 * Phase 4). Safe to call on every startup: permissions are requested only when
 * not already granted, and failures never block the app.
 */
export async function initNotifications(): Promise<void> {
  if (Platform.OS === 'web') {
    // Web push (VAPID) lands in Phase 4; skip the native module for now.
    return;
  }

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      await Notifications.requestPermissionsAsync();
    }

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: true,
      }),
    });
  } catch {
    // Notifications are best-effort; ignore providers that are unavailable.
  }
}

/** Local test notification used by the reminder settings screen. */
export async function sendTestNotification(title: string, body: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: null,
  });
}
