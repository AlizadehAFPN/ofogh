import { useState } from 'react';
import { Platform, useColorScheme, useWindowDimensions } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/data/settings';

export interface Colors {
  background: string;
  surface: string;
  /** One step off the surface: inputs, quiet buttons, empty tracks. */
  sunken: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  line: string;
  /** The one solid button. Ink, not a hue: colour here only ever means time. */
  action: string;
  onAction: string;
  danger: string;
  scrim: string;
}

const LIGHT: Colors = {
  background: '#EAF1F7',
  surface: '#FFFFFF',
  sunken: '#E3EBF3',
  ink: '#14233B',
  inkSoft: '#44546D',
  inkFaint: '#5C6B82',
  line: '#D5E0EA',
  action: '#14233B',
  onAction: '#FFFFFF',
  danger: '#B3122F',
  scrim: 'rgba(10, 20, 38, 0.45)',
};

const DARK: Colors = {
  background: '#0B1222',
  surface: '#151E34',
  sunken: '#1E2942',
  ink: '#EAF0FA',
  inkSoft: '#B4C0D6',
  inkFaint: '#93A1BB',
  line: '#26324D',
  action: '#EAF0FA',
  onAction: '#0F1930',
  danger: '#FF8490',
  scrim: 'rgba(2, 5, 12, 0.65)',
};

export const fonts = {
  regular: 'Estedad_400Regular',
  medium: 'Estedad_500Medium',
  bold: 'Estedad_700Bold',
  /** Headlines and the numbers that count the days. */
  display: 'Lalezar_400Regular',
} as const;

export const radius = { small: 12, medium: 18, large: 26, full: 999 } as const;

export interface Theme {
  dark: boolean;
  colors: Colors;
}

const THEMES: Record<'light' | 'dark', Theme> = {
  light: { dark: false, colors: LIGHT },
  dark: { dark: true, colors: DARK },
};

export function useTheme(): Theme {
  const system = useColorScheme();
  const choice = useSettings((s) => s.theme);
  const scheme = choice === 'system' ? system : choice;
  return THEMES[scheme === 'dark' ? 'dark' : 'light'];
}

export interface Layout {
  width: number;
  height: number;
  /** `phone`: bottom bar. `tablet`: side rail. `desktop`: side bar and a detail pane. */
  size: 'phone' | 'tablet' | 'desktop';
  /** Space at the sides of a screen. */
  gutter: number;
}

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  const size = width >= 1080 ? 'desktop' : width >= 720 ? 'tablet' : 'phone';
  return { width, height, size, gutter: size === 'phone' ? 18 : 28 };
}

/** Higher than any phone's navigation bar, lower than any keyboard. */
const HIGHEST_BAR = 64;

/**
 * The room the system's own bars take. Android adds the open keyboard to the bottom one; that is
 * left out here, so nothing at the bottom of a page jumps up when typing starts.
 */
export function useInsets(): EdgeInsets {
  const insets = useSafeAreaInsets();
  const [bar, setBar] = useState(() => Math.min(HIGHEST_BAR, initialWindowMetrics?.insets.bottom ?? 0));
  if (insets.bottom <= HIGHEST_BAR && insets.bottom !== bar) setBar(insets.bottom);
  return insets.bottom <= HIGHEST_BAR ? insets : { ...insets, bottom: bar };
}

export const isWeb = Platform.OS === 'web';
