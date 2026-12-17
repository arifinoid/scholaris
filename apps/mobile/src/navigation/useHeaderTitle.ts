import { useLayoutEffect } from 'react';
import { useNavigation } from '@react-navigation/native';

/**
 * Sets the native-stack header title from a localized string.
 *
 * Screen titles come from i18n, but React Navigation reads them from
 * `options`, so each admin screen pushes its translated title in an effect. On
 * screens without a header (the tab root) `setOptions` is a no-op.
 */
export function useHeaderTitle(title: string) {
  const navigation = useNavigation();

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);
}
