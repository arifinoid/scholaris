import { Platform } from 'react-native';

/**
 * Typography tokens for gluestack-ui.
 *
 * No custom font files are bundled yet; we resolve to the platform default
 * (System on iOS, Roboto on Android) with a web-friendly CSS stack. Load a
 * branded family later with `expo-font` and point these tokens at it.
 */
const nativeFont = Platform.select({ ios: 'System', android: 'Roboto', default: 'System' });
const webFont = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

export const typography = {
  fonts: {
    heading: Platform.select({ web: webFont, default: nativeFont }) ?? nativeFont,
    body: Platform.select({ web: webFont, default: nativeFont }) ?? nativeFont,
    mono:
      Platform.select({
        web: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        default: 'Menlo',
      }) ?? 'Menlo',
  },
  fontSizes: {
    '2xs': 10,
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
    '5xl': 48,
  },
  fontWeights: {
    hairline: '100',
    thin: '200',
    light: '300',
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
    black: '900',
  },
  lineHeights: {
    '2xs': 14,
    xs: 16,
    sm: 20,
    md: 24,
    lg: 28,
    xl: 32,
    '2xl': 36,
    '3xl': 40,
    '4xl': 48,
  },
  letterSpacings: {
    xs: -0.4,
    sm: -0.2,
    md: 0,
    lg: 0.2,
    xl: 0.4,
  },
} as const;

export type TypographyToken = keyof typeof typography;
