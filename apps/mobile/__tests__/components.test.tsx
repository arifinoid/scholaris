import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';

import { Button, Input } from '../src/components';
import { renderWithProviders } from '../src/test-utils/render';

describe('Button', () => {
  it('renders the label', async () => {
    await renderWithProviders(<Button label="Save" />);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('is exposed as a button to assistive tech', async () => {
    await renderWithProviders(<Button label="Save" />);
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Save" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress while disabled', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button label="Save" onPress={onPress} disabled />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Input', () => {
  it('renders a label and accepts text', async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(
      <Input label="Email" value="" onChangeText={onChangeText} testID="email" />,
    );
    expect(screen.getByText('Email')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('email'), 'user@example.com');
    expect(onChangeText).toHaveBeenCalledWith('user@example.com');
  });
});
