import React from 'react';

import { Button as GluestackButtonBase, ButtonSpinner, ButtonText } from '@gluestack-ui/themed';

import { layout } from '../theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  /** Stretch to the full width of the parent. */
  block?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}

/**
 * gluestack-ui v1 types its styled components loosely (`IButtonProps`), so the
 * styled props (`action`, `variant`, `size`) are not part of the public type.
 * We expose a small typed API and cast at the boundary.
 */
const GluestackButton = GluestackButtonBase as unknown as React.ComponentType<
  React.PropsWithChildren<Record<string, unknown>>
>;
const StyledButtonText = ButtonText as unknown as React.ComponentType<{
  children?: React.ReactNode;
  size?: string;
}>;

const sizeTokens: Record<ButtonSize, string> = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
};

const variantTokens: Record<ButtonVariant, { action?: string; variant?: string }> = {
  primary: { action: 'primary', variant: 'solid' },
  secondary: { action: 'secondary', variant: 'solid' },
  outline: { action: 'primary', variant: 'outline' },
  ghost: { action: 'primary', variant: 'ghost' },
  destructive: { action: 'negative', variant: 'solid' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  block = false,
  testID,
  accessibilityLabel,
}: ButtonProps) {
  const tokens = variantTokens[variant];
  const isDisabled = disabled || loading;
  // The outline/ghost variants render dark text on a light background, so a
  // white spinner would be invisible; match the spinner to the label tone.
  const spinnerColor =
    variant === 'outline' || variant === 'ghost' ? '$primary700' : '$backgroundLight0';

  return (
    <GluestackButton
      onPress={onPress}
      disabled={isDisabled}
      isDisabled={isDisabled}
      action={tokens.action}
      variant={tokens.variant}
      size={sizeTokens[size]}
      minHeight={layout.minTouchTarget}
      w={block ? '100%' : undefined}
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
    >
      {loading ? <ButtonSpinner color={spinnerColor} /> : null}
      <StyledButtonText size={sizeTokens[size]}>{label}</StyledButtonText>
    </GluestackButton>
  );
}
