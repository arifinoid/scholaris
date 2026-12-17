import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout } from '../theme/tokens';

export interface AdminListRowProps {
  title: string;
  subtitle?: string;
  /** Right-hand accessory, usually a `StatusBadge`. */
  trailing?: React.ReactNode;
  /**
   * Accessible name of `trailing`. The label overrides the children, so a badge
   * that is not described here is never announced.
   */
  trailingLabel?: string;
  onPress: () => void;
  testID?: string;
}

/**
 * A tappable admin row: title, optional subtitle, and an optional trailing
 * badge. Used by the console and by every admin list so rows share one
 * accessible button treatment and touch target.
 */
export function AdminListRow({
  title,
  subtitle,
  trailing,
  trailingLabel,
  onPress,
  testID,
}: AdminListRowProps) {
  const parts = [title, subtitle, trailingLabel].filter(Boolean);

  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={parts.join(', ')}
      style={({ pressed }) => [styles.base, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      <Text style={styles.chevron} accessibilityElementsHidden importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.backgroundLight0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight200,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textLight900,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textLight500,
  },
  trailing: {
    alignSelf: 'center',
  },
  chevron: {
    fontSize: 20,
    color: colors.textLight400,
  },
});
