import React from 'react';

import { NavigationContainer, DefaultTheme, type Theme } from '@react-navigation/native';

import { colors } from '../theme/tokens';
import { RootNavigator } from './RootNavigator';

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
 * Navigation root. Kept separate from `App` so screens can be tested in
 * isolation with their own navigation container.
 */
export function AppNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <RootNavigator />
    </NavigationContainer>
  );
}
