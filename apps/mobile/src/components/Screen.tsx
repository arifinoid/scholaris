import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors } from '../theme/tokens';

export interface ScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
  backgroundColor?: string;
}

/** App-wide safe-area wrapper with the default Scholaris background. */
export function Screen({
  children,
  style,
  edges = ['top'],
  backgroundColor = colors.backgroundLight50,
}: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor }, style]} testID="screen">
      <StatusBar style="auto" />
      {children}
    </SafeAreaView>
  );
}
