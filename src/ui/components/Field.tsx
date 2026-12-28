import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, type StyleProp, type TextInputProps, type TextStyle } from 'react-native';

import { fonts, isWeb, radius, useTheme } from '../theme';

/** What a `ref` on a field gives: something to focus. */
export type FieldRef = ComponentRef<typeof TextInput>;

export interface FieldProps extends Omit<TextInputProps, 'style'> {
  /** Read by screen readers; the visible label stands above the field. */
  label: string;
  ref?: Ref<FieldRef>;
  style?: StyleProp<TextStyle>;
}

export function Field({ label, style, ...props }: FieldProps) {
  const { colors, dark } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={colors.inkFaint}
      selectionColor={dark ? '#7FA8E0' : '#3E72B8'}
      keyboardAppearance={dark ? 'dark' : 'light'}
      maxFontSizeMultiplier={1.35}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[
        {
          fontFamily: fonts.medium,
          // Safari on a phone zooms into anything smaller than 16.
          fontSize: 16,
          color: colors.ink,
          backgroundColor: colors.sunken,
          borderRadius: radius.medium,
          borderWidth: 1.5,
          borderColor: focused ? colors.inkFaint : colors.sunken,
          paddingHorizontal: 16,
          paddingVertical: 12,
          minHeight: 50,
        },
        // Always Persian, and unlike in Text these sides are not mirrored on a phone.
        { textAlign: 'right', writingDirection: 'rtl' },
        isWeb && ({ outlineStyle: 'none' } as unknown as TextStyle),
        style,
      ]}
    />
  );
}
