import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { formatNumber } from '../utils/format';

export interface DeadlineCountdownProps {
  /** UTC ISO-8601 deadline, or null when the scholarship has none. */
  deadline: string | null;
  /** Injectable clock for tests; defaults to now. */
  now?: Date;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Localized deadline countdown. Renders "N days left" / "Due today" /
 * "Deadline passed" per the active locale.
 */
export function DeadlineCountdown({ deadline, now, style, testID }: DeadlineCountdownProps) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const clock = now ?? new Date();

  let label: string;
  let tone: string = colors.primary700;

  if (!deadline) {
    label = t('detail.no_deadline');
    tone = colors.textLight500;
  } else {
    const target = new Date(deadline);
    if (Number.isNaN(target.getTime())) {
      label = t('detail.no_deadline');
      tone = colors.textLight500;
    } else {
      // Whole days remaining: anything later today is "due today", not "1 day".
      const diffDays = Math.floor((target.getTime() - clock.getTime()) / DAY_MS);
      if (diffDays > 0) {
        label = t('detail.countdown_days', { count: formatNumber(diffDays, locale) });
      } else if (diffDays === 0) {
        label = t('detail.countdown_today');
        tone = colors.warning700;
      } else {
        label = t('detail.countdown_passed');
        tone = colors.error600;
      }
    }
  }

  return (
    <Text style={[styles.label, { color: tone }, style]} testID={testID}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
