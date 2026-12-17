import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { registerPushToken, unregisterPushToken } from '../api/pushTokens';
import type { PushPlatform } from '../api/types';
import { navigateFromNotificationUrl } from '../navigation/notificationNavigation';
import { useAuthStore } from '../store/authStore';
import {
  deleteStoredPushToken,
  readStoredPushToken,
  writeStoredPushToken,
} from '../storage/pushTokenStorage';
import { registerWebPush, showWebNotification, unregisterWebPush } from './webPush';

function currentPlatform(): PushPlatform {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'web';
}

/**
 * Push notification bootstrap. Native uses Expo Push; web subscribes through
 * the service worker (VAPID). Safe to call on every startup: permissions are
 * requested only when not already granted, and failures never block the app.
 */
export async function initNotifications(): Promise<void> {
  if (Platform.OS === 'web') {
    await syncPushRegistration();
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

  // Tapping a notification opens the screen named by its `data.url`. Tracking
  // the identifiers already handled keeps a cold-start tap from firing twice.
  const handledNotificationIds = new Set<string>();
  const openNotificationUrl = (response: Notifications.NotificationResponse): void => {
    const identifier = response.notification.request.identifier;
    if (handledNotificationIds.has(identifier)) return;
    handledNotificationIds.add(identifier);
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url) {
      navigateFromNotificationUrl(url);
    }
  };

  Notifications.addNotificationResponseReceivedListener(openNotificationUrl);

  // A notification that launched the app can arrive before the listener above
  // is registered; handle it once. The navigator flushes the route on ready.
  const launchResponse = Notifications.getLastNotificationResponse();
  if (launchResponse) openNotificationUrl(launchResponse);

  await syncPushRegistration();
}

/**
 * Registers the device's push token with the API when a user is signed in:
 * Expo Push on native, a VAPID browser subscription on web. The last
 * registered token is persisted so an unchanged token is not re-sent on every
 * startup; a different signed-in user always re-registers.
 */
export async function syncPushRegistration(): Promise<void> {
  const { isAuthenticated, user } = useAuthStore.getState();
  if (!isAuthenticated || !user) return;

  if (Platform.OS === 'web') {
    await registerWebPush();
    return;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync();
    if (!token) return;

    const platform = currentPlatform();
    const stored = await readStoredPushToken();
    if (stored?.token === token && stored.userId === user.id) return;

    await registerPushToken(token, platform);
    await writeStoredPushToken({ token, platform, userId: user.id });
  } catch {
    // Registration is best-effort: a failure must never block startup.
  }
}

/**
 * Removes the stored push token from the API. Called on logout; failures are
 * ignored so signing out always completes and the local token is still cleared.
 */
export async function unregisterDevicePushToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await unregisterWebPush();
    return;
  }

  const stored = await readStoredPushToken();
  if (!stored) return;

  try {
    await unregisterPushToken(stored.token);
  } catch {
    // Best-effort: the token may already be gone server-side.
  } finally {
    await deleteStoredPushToken();
  }
}

/** Local test notification used by the reminder settings screen. */
export async function sendTestNotification(title: string, body: string): Promise<void> {
  if (Platform.OS === 'web') {
    await showWebNotification(title, body);
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: null,
  });
}
