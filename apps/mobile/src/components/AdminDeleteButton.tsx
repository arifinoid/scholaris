import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from './Button';

export interface AdminDeleteButtonProps {
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** testID of the arm button; the confirm/cancel pair derives its own ids. */
  testID?: string;
  /** Hide the two-step prompt and destroy in one tap. Off by default. */
  immediate?: boolean;
}

/**
 * Two-step destructive action.
 *
 * Admin deletes are irreversible (a scholarship loses its documents, steps and
 * timeline with it), so the button arms first and asks for confirmation. The
 * confirmation is rendered inline rather than through `Alert` so it is
 * reachable by keyboard and screen reader and can be asserted in tests.
 */
export function AdminDeleteButton({
  onConfirm,
  loading = false,
  disabled = false,
  testID,
  immediate = false,
}: AdminDeleteButtonProps) {
  const { t } = useTranslation();
  const [armed, setArmed] = React.useState(false);

  if (immediate) {
    return (
      <Button
        label={t('admin.form.delete')}
        variant="destructive"
        size="sm"
        loading={loading}
        disabled={disabled}
        onPress={onConfirm}
        testID={testID}
      />
    );
  }

  if (!armed) {
    return (
      <Button
        label={t('admin.form.delete')}
        variant="outline"
        size="sm"
        disabled={disabled}
        onPress={() => setArmed(true)}
        testID={testID}
      />
    );
  }

  return (
    <View style={styles.row}>
      <Button
        label={t('admin.confirm.cancel')}
        variant="ghost"
        size="sm"
        onPress={() => setArmed(false)}
        testID={testID ? `${testID}-cancel` : undefined}
      />
      <Button
        label={t('admin.confirm.confirm_delete')}
        variant="destructive"
        size="sm"
        loading={loading}
        onPress={onConfirm}
        testID={testID ? `${testID}-confirm` : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
