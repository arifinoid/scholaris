import React from 'react';
import { render } from '@testing-library/react-native';
import { GluestackUIProvider } from '@gluestack-ui/themed';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { LanguageProvider } from '../i18n/LanguageProvider';
import { theme } from '../theme';

/**
 * Renders a screen with the app's providers (gluestack theme, TanStack Query,
 * i18n) so screen-level tests exercise the same wiring as the real app.
 */
export function renderApp(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });

  return render(
    <GluestackUIProvider config={theme}>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>{ui}</LanguageProvider>
      </QueryClientProvider>
    </GluestackUIProvider>,
  );
}
