import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/tokens';

export interface SectionHeaderProps {
  title: string;
  action?: React.ReactNode;
  testID?: string;
}

export function SectionHeader({ title, action, testID }: SectionHeaderProps) {
  return (
    <View style={styles.row} testID={testID}>
      <Text style={styles.title}>{title}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textLight900,
  },
});
