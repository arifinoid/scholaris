import React from 'react';

import {
  NavigationContainer,
  DefaultTheme,
  type LinkingOptions,
  type Theme,
} from '@react-navigation/native';

import { colors } from '../theme/tokens';
import { handlePendingNotificationUrl } from './notificationNavigation';
import { navigationRef } from './navigationRef';
import { RootNavigator } from './RootNavigator';
import type { RootStackParamList } from './types';

export const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary600,
    background: colors.backgroundLight50,
    card: colors.backgroundLight0,
    text: colors.textLight900,
    border: colors.borderLight200,
    notification: colors.error500,
  },
};

/**
 * Deep-link configuration. On web React Navigation matches the path portion of
 * the URL (`/scholarships/:slug`); on native the `scholaris://` scheme prefix is
 * stripped before the same config is applied. The tab screens are mapped too
 * so in-app navigation keeps a clean, shareable URL.
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['scholaris://'],
  config: {
    initialRouteName: 'Main',
    screens: {
      Main: {
        screens: {
          Directory: '',
          Tracker: 'tracker',
          Notifications: 'notifications',
          Profile: 'profile',
        },
      },
      Detail: 'scholarships/:slug',
      ApplicationDetail: 'applications/:id',
      Login: 'login',
      Register: 'register',
      // React Navigation matches this path but cannot parse the `#token`/`#error`
      // fragment (web linking only sees `pathname + search`), so the screen
      // reads `window.location.hash` itself.
      AuthCallback: 'auth/callback',
      Admin: 'admin',
      AdminScholarships: 'admin/scholarships',
      AdminScholarshipEdit: 'admin/scholarships/:id?',
      AdminSources: 'admin/sources',
      AdminSourceEdit: 'admin/sources/:id?',
      AdminScrapeRuns: 'admin/scrape-runs',
      AdminScrapeRunDetail: 'admin/scrape-runs/:id',
      AdminReports: 'admin/reports',
      AdminReportDetail: 'admin/reports/:id',
    },
  },
};

/**
 * Navigation root. Kept separate from `App` so screens can be tested in
 * isolation with their own navigation container.
 */
export function AppNavigator() {
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      linking={linking}
      // A notification that cold-started the app is routed once the container
      // is mounted.
      onReady={handlePendingNotificationUrl}
      // Screen-level `useDocumentMeta` owns the document title on web.
      documentTitle={{ enabled: false }}
    >
      <RootNavigator />
    </NavigationContainer>
  );
}
