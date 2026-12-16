import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, layout } from '../theme/tokens';

export interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  testID?: string;
}

export function Chip({ label, active = false, onPress, testID }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      // `accessibilityState.selected` is not forwarded by react-native-web and
      // is not valid for role=button; `aria-pressed` is the web-safe mapping.
      aria-pressed={active}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.base,
        active ? styles.active : styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, active ? styles.activeLabel : styles.inactiveLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  active: {
    backgroundColor: colors.primary700,
    borderColor: colors.primary700,
  },
  inactive: {
    backgroundColor: colors.backgroundLight0,
    borderColor: colors.borderLight300,
  },
  pressed: {
    opacity: 0.8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  activeLabel: {
    color: colors.textLight0,
  },
  inactiveLabel: {
    color: colors.textLight700,
  },
});
