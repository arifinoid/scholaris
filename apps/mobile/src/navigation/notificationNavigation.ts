import type { TabName } from './types';
import { navigationRef } from './navigationRef';

/**
 * Maps a notification `data.url` (the backend sends `/applications/{id}`) onto
 * an in-app route. Unknown paths are ignored so a stale payload cannot push the
 * user into an invalid screen.
 */
export type NotificationRoute =
  | { name: 'Detail'; params: { slug: string } }
  | { name: 'ApplicationDetail'; params: { id: number } }
  | { name: 'Main'; params: { screen: TabName } };

const TAB_ROUTES: Record<string, TabName> = {
  directory: 'Directory',
  tracker: 'Tracker',
  notifications: 'Notifications',
  profile: 'Profile',
};

/** Resolves a notification URL such as `/applications/12` to a screen route. */
export function resolveNotificationRoute(url: string): NotificationRoute | null {
  const path = url.split('?')[0].split('#')[0].replace(/^\/+/, '');
  const [head, ...rest] = path.split('/').filter(Boolean);

  if (!head) {
    return { name: 'Main', params: { screen: 'Directory' } };
  }

  if (head === 'applications') {
    const id = Number(rest[0]);
    if (rest.length === 1 && Number.isInteger(id) && id > 0) {
      return { name: 'ApplicationDetail', params: { id } };
    }
    return null;
  }

  if (head === 'scholarships' && rest.length === 1 && rest[0]) {
    return { name: 'Detail', params: { slug: rest[0] } };
  }

  const tab: TabName | undefined = TAB_ROUTES[head];
  if (tab && rest.length === 0) {
    return { name: 'Main', params: { screen: tab } };
  }

  return null;
}

let pendingNotificationUrl: string | null = null;

/**
 * Opens the screen named by a notification URL. If the navigation container is
 * not mounted yet (a notification that cold-started the app), the URL is held
 * until `handlePendingNotificationUrl` runs.
 */
export function navigateFromNotificationUrl(url: string): void {
  if (!navigationRef.isReady()) {
    pendingNotificationUrl = url;
    return;
  }
  dispatchNotificationRoute(resolveNotificationRoute(url));
}

/** Flushes a notification URL captured before the navigator was ready. */
export function handlePendingNotificationUrl(): void {
  if (!pendingNotificationUrl) return;
  const url = pendingNotificationUrl;
  pendingNotificationUrl = null;
  if (navigationRef.isReady()) {
    dispatchNotificationRoute(resolveNotificationRoute(url));
  }
}

function dispatchNotificationRoute(route: NotificationRoute | null): void {
  if (!route) return;
  switch (route.name) {
    case 'ApplicationDetail':
      navigationRef.navigate('ApplicationDetail', { id: route.params.id });
      break;
    case 'Detail':
      navigationRef.navigate('Detail', { slug: route.params.slug });
      break;
    default:
      navigationRef.navigate('Main', { screen: route.params.screen });
      break;
  }
}
