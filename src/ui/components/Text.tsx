import type { ReactNode } from 'react';
import { Platform, Text as NativeText, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { fonts, useTheme } from '../theme';

const VARIANTS = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 46 },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 36 },
  heading: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 28 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 26 },
  strong: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 26 },
  label: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 22 },
  small: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 20 },
} as const satisfies Record<string, TextStyle>;

/**
 * The app always reads right to left. On a phone React Native mirrors `left` in a right-to-left
 * layout, so there it means "start"; the browser does not mirror it.
 */
export const startAligned: TextStyle = Platform.select<TextStyle>({
  web: { textAlign: 'right' },
  default: { textAlign: 'left', writingDirection: 'rtl' },
});

/**
 * A large number in the display face that takes up `box` of height. An iPhone cuts the top off
 * glyphs whose line is lower than the font's own, so the line keeps that height and the margins
 * take the rest back.
 */
export function bigNumber(fontSize: number, box: number): TextStyle {
  const lineHeight = Math.ceil(fontSize * 1.57);
  return { fontSize, lineHeight, marginVertical: (box - lineHeight) / 2 };
}

export type TextVariant = keyof typeof VARIANTS;

export interface AppTextProps extends Omit<TextProps, 'style'> {
  variant?: TextVariant;
  /** A colour of the theme, or any colour. */
  color?: 'ink' | 'inkSoft' | 'inkFaint' | 'danger' | (string & {});
  center?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
}

export function Text({ variant = 'body', color = 'ink', center, style, ...props }: AppTextProps) {
  const { colors } = useTheme();
  const resolved = color in colors ? colors[color as keyof typeof colors] : color;
  return (
    <NativeText
      maxFontSizeMultiplier={1.35}
      {...props}
      style={[VARIANTS[variant], startAligned, center && { textAlign: 'center' }, { color: resolved }, style]}
    />
  );
}
