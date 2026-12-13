import React from 'react';
import type { TextInputProps } from 'react-native';

import {
  FormControl,
  FormControlError,
  FormControlErrorText,
  FormControlHelper,
  FormControlHelperText,
  FormControlLabel,
  FormControlLabelText,
  Input as GluestackInputBase,
  InputField,
} from '@gluestack-ui/themed';
import { Text } from '@gluestack-ui/themed';

export type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps extends Omit<TextInputProps, 'onChangeText'> {
  label?: string;
  helperText?: string;
  errorText?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  size?: InputSize;
  testID?: string;
}

const GluestackInput = GluestackInputBase as unknown as React.ComponentType<
  React.PropsWithChildren<Record<string, unknown>>
>;
const GluestackInputField = InputField as unknown as React.ComponentType<Record<string, unknown>>;

/**
 * Labeled text input with helper/error states. Built on gluestack-ui
 * `Input` + `InputField`; the styled props are cast because gluestack-ui v1
 * ships loose typings for styled components.
 */
export function Input({
  label,
  helperText,
  errorText,
  value,
  onChangeText,
  size = 'md',
  testID,
  ...rest
}: InputProps) {
  const isInvalid = Boolean(errorText);

  return (
    <FormControl isInvalid={isInvalid} size={size}>
      {label ? (
        <FormControlLabel>
          <FormControlLabelText>
            <Text size="sm" fontWeight="$medium" color="$textLight700">
              {label}
            </Text>
          </FormControlLabelText>
        </FormControlLabel>
      ) : null}
      <GluestackInput variant="outline" size={size} isInvalid={isInvalid}>
        <GluestackInputField
          value={value}
          onChangeText={onChangeText}
          testID={testID}
          accessibilityLabel={label}
          {...rest}
        />
      </GluestackInput>
      {isInvalid ? (
        <FormControlError>
          <FormControlErrorText>{errorText}</FormControlErrorText>
        </FormControlError>
      ) : helperText ? (
        <FormControlHelper>
          <FormControlHelperText>{helperText}</FormControlHelperText>
        </FormControlHelper>
      ) : null}
    </FormControl>
  );
}
