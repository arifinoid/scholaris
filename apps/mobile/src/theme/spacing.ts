/**
 * 4px-base spacing scale. Keys are compatible with the gluestack-ui `space`
 * tokens so stock components (`p="$4"`, `gap="$2"`, ...) keep working.
 */
export const spacing = {
  px: '1px',
  '0': 0,
  '0.5': 2,
  '1': 4,
  '1.5': 6,
  '2': 8,
  '2.5': 10,
  '3': 12,
  '3.5': 14,
  '4': 16,
  '4.5': 18,
  '5': 20,
  '6': 24,
  '7': 28,
  '8': 32,
  '9': 36,
  '10': 40,
  '11': 44,
  '12': 48,
  '14': 56,
  '16': 64,
  '20': 80,
  '24': 96,
  '32': 128,
  '40': 160,
  '48': 192,
  '56': 224,
  '64': 256,
} as const;

export type SpacingToken = keyof typeof spacing;

/** Semantic spacing used by screens (not a gluestack token). */
export const layout = {
  screenPadding: 16 as number,
  cardGap: 12 as number,
  sectionGap: 24 as number,
  minTouchTarget: 44 as number,
} as const;
