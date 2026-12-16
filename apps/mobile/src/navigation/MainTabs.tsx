import React from 'react';
import { useTranslation } from 'react-i18next';

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AtSignIcon, BellIcon, CheckIcon, GlobeIcon } from '@gluestack-ui/themed';

import { colors } from '../theme/tokens';
import { DirectoryScreen } from '../screens/DirectoryScreen';
import { TrackerScreen } from '../screens/TrackerScreen';
import { NotificationCenterScreen } from '../screens/NotificationCenterScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import type { MainTabParamList, TabName } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const tabIcons: Record<TabName, React.ComponentType<{ color: string; size?: number }>> = {
  Directory: GlobeIcon as unknown as React.ComponentType<{ color: string; size?: number }>,
  Tracker: CheckIcon as unknown as React.ComponentType<{ color: string; size?: number }>,
  Notifications: BellIcon as unknown as React.ComponentType<{ color: string; size?: number }>,
  Profile: AtSignIcon as unknown as React.ComponentType<{ color: string; size?: number }>,
};

export function MainTabs() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary600,
        tabBarInactiveTintColor: colors.textLight500,
        tabBarStyle: {
          backgroundColor: colors.backgroundLight0,
          borderTopColor: colors.borderLight200,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size }) => {
          const Icon = tabIcons[route.name as TabName];
          return <Icon color={color} size={size} />;
        },
      })}
    >
      <Tab.Screen
        name="Directory"
        component={DirectoryScreen}
        options={{ title: t('nav.directory'), tabBarButtonTestID: 'tab-directory' }}
      />
      <Tab.Screen
        name="Tracker"
        component={TrackerScreen}
        options={{ title: t('nav.tracker'), tabBarButtonTestID: 'tab-tracker' }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationCenterScreen}
        options={{
          title: t('nav.notifications'),
          tabBarButtonTestID: 'tab-notifications',
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: t('nav.profile'), tabBarButtonTestID: 'tab-profile' }}
      />
    </Tab.Navigator>
  );
}
