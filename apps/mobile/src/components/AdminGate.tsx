import React, { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen } from './index';
import { useAuthStore } from '../store/authStore';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export interface AdminGateProps {
  children: React.ReactNode;
}

/**
 * Renders a screen only for a signed-in admin.
 *
 * This is a navigation convenience, not a security boundary: every
 * `/api/v1/admin/**` route is gated by the bearer-token guard and
 * `RequireAdmin` on the server, so a non-admin who bypasses this component
 * still gets a 403. The three states (signed out, wrong role, allowed) are
 * rendered explicitly so a shared admin link degrades into a readable notice.
 */
export function AdminGate({ children }: AdminGateProps) {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const role = useAuthStore((state) => state.user?.role);
  const blocked = !isAuthenticated || role !== 'admin';

  // The screen body sets its own header title, but it never mounts for a blocked
  // visitor, so the header would fall back to the raw route name.
  useLayoutEffect(() => {
    if (blocked) {
      navigation.setOptions({ title: t('admin.title') });
    }
  }, [blocked, navigation, t]);

  if (!isAuthenticated) {
    return (
      <Screen>
        <EmptyState
          title={t('admin.gate.sign_in_title')}
          hint={t('admin.gate.sign_in_hint')}
          testID="admin-gate-signed-out"
        />
        <View style={styles.action}>
          <Button
            label={t('admin.gate.sign_in')}
            onPress={() => navigation.navigate('Login')}
            testID="admin-gate-sign-in"
          />
        </View>
      </Screen>
    );
  }

  if (role !== 'admin') {
    return (
      <Screen>
        <EmptyState
          title={t('admin.gate.forbidden_title')}
          hint={t('admin.gate.forbidden_hint')}
          testID="admin-gate-forbidden"
        />
      </Screen>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  action: {
    alignSelf: 'center',
  },
});
