import React from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Card as GluestackCardBase } from '@gluestack-ui/themed';

import { colors } from '../theme/tokens';

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const GluestackCard = GluestackCardBase as unknown as React.ComponentType<
  React.PropsWithChildren<Record<string, unknown>>
>;

export function Card({ children, onPress, padded = true, style, testID }: CardProps) {
  const baseStyle: StyleProp<ViewStyle> = {
    backgroundColor: colors.backgroundLight0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderLight200,
    padding: padded ? 16 : 0,
  };

  if (!onPress) {
    return (
      <GluestackCard style={[baseStyle, style]} testID={testID}>
        {children}
      </GluestackCard>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) => [baseStyle, { opacity: pressed ? 0.85 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}
