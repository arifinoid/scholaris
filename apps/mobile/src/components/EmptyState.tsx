import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/tokens';

export interface EmptyStateProps {
  title: string;
  hint?: string;
  testID?: string;
}

export function EmptyState({ title, hint, testID }: EmptyStateProps) {
  return (
    <View style={styles.container} testID={testID}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textLight800,
    textAlign: 'center',
  },
  hint: {
    marginTop: 8,
    fontSize: 14,
    color: colors.textLight500,
    textAlign: 'center',
  },
});
