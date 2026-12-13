import { config } from '@gluestack-ui/config';

import { colors } from './colors';
import { spacing } from './spacing';
import { typography } from './typography';

/**
 * Scholaris design tokens.
 *
 * Extends the stock gluestack-ui config: the brand palette is injected through
 * the semantic token names the default components already reference, so no
 * per-component theme overrides are required.
 */
export const theme = {
  ...config,
  tokens: {
    ...config.tokens,
    colors: {
      ...config.tokens.colors,
      ...colors,
    },
    space: {
      ...config.tokens.space,
      ...spacing,
    },
    fonts: {
      ...typography.fonts,
    },
    fontSizes: {
      ...typography.fontSizes,
    },
    fontWeights: {
      ...typography.fontWeights,
    },
    lineHeights: {
      ...typography.lineHeights,
    },
    letterSpacings: {
      ...typography.letterSpacings,
    },
  },
} as const;

export type AppTheme = typeof theme;

export { colors, spacing, typography } from './tokens';
