import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GluestackUIProvider } from '@gluestack-ui/themed';

import { AppNavigator } from './src/navigation/AppNavigator';
import { LanguageProvider } from './src/i18n/LanguageProvider';
import { initNotifications } from './src/notifications';
import { useAuthStore } from './src/store/authStore';
import { theme } from './src/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  useEffect(() => {
    void (async () => {
      // Restore the session first so push registration only runs for signed-in
      // users; notification bootstrap is best-effort.
      await useAuthStore.getState().hydrate();
      await initNotifications();
    })();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <GluestackUIProvider config={theme}>
          <QueryClientProvider client={queryClient}>
            <LanguageProvider>
              <AppNavigator />
            </LanguageProvider>
          </QueryClientProvider>
        </GluestackUIProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
