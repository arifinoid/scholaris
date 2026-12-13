import React from 'react';
import { render } from '@testing-library/react-native';
import { GluestackUIProvider } from '@gluestack-ui/themed';

import { theme } from '../theme';

/**
 * Renders a component inside the app's gluestack-ui provider so styled
 * components can resolve design tokens in tests.
 */
export function renderWithProviders(ui: React.ReactElement) {
  return render(<GluestackUIProvider config={theme}>{ui}</GluestackUIProvider>);
}
