import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/tokens';

export type BadgeTone = 'success' | 'warning' | 'info' | 'neutral' | 'danger';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  testID?: string;
}

const toneStyles: Record<BadgeTone, { bg: string; fg: string }> = {
  success: { bg: colors.success100, fg: colors.success700 },
  warning: { bg: colors.warning100, fg: colors.warning700 },
  info: { bg: colors.info100, fg: colors.info700 },
  neutral: { bg: colors.backgroundLight100, fg: colors.textLight600 },
  danger: { bg: colors.error100, fg: colors.error700 },
};

export function StatusBadge({ label, tone = 'neutral', testID }: StatusBadgeProps) {
  const palette = toneStyles[tone];
  return (
    <View style={[styles.base, { backgroundColor: palette.bg }]} testID={testID}>
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
