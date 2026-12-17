import React from 'react';
import { Switch as GluestackSwitch } from '@gluestack-ui/themed';

export interface AdminSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}

/**
 * gluestack-ui v1 types its styled components loosely, so the controlled
 * `value` / `onValueChange` pair is cast at this one boundary. The wrapper
 * component itself forwards both (see `@gluestack-ui/switch`).
 */
const StyledSwitch = GluestackSwitch as unknown as React.ComponentType<{
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}>;

/** A labelled boolean toggle used by the admin forms. */
export function AdminSwitch({
  value,
  onValueChange,
  disabled = false,
  testID,
  accessibilityLabel,
}: AdminSwitchProps) {
  return (
    <StyledSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
