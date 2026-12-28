import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useSettings } from '@/data/settings';
import { loadData, useData } from '@/data/store';
import { useReminders } from '@/features/reminders/reminders';
import { useAutoSync } from '@/features/sync/sync';
import { Button, isWeb, Text, ToastHost, useLayout, useTheme } from '@/ui';

export const unstable_settings = { anchor: '(tabs)' };

const FONTS = {
  Estedad_400Regular: require('@/assets/fonts/Estedad_400Regular.ttf'),
  Estedad_500Medium: require('@/assets/fonts/Estedad_500Medium.ttf'),
  Estedad_700Bold: require('@/assets/fonts/Estedad_700Bold.ttf'),
  Lalezar_400Regular: require('@/assets/fonts/Lalezar_400Regular.ttf'),
};

void SplashScreen.preventAutoHideAsync();
void loadData();

export default function RootLayout() {
  const [fontsReady, fontsFailed] = useFonts(FONTS);
  const { ready, failed } = useData();
  const theme = useTheme();
  const { colors, dark } = theme;
  const choice = useSettings((s) => s.theme);
  useAutoSync();
  useReminders();

  const shown = (fontsReady || fontsFailed !== null) && (ready || failed);
  useEffect(() => {
    if (shown) void SplashScreen.hideAsync();
  }, [shown]);

  useEffect(() => {
    // System parts (the keyboard, alerts, the browser's scroll bars) follow the choice made here.
    if (isWeb) {
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.background);
    } else {
      Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
      void SystemUI.setBackgroundColorAsync(colors.background);
    }
  }, [choice, dark, colors.background]);

  if (!shown) return null;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* In the browser this is what turns `start` and `end` around; a phone build is right-to-left as a whole. */}
      <View style={{ flex: 1, backgroundColor: colors.background }} {...(isWeb ? { dir: 'rtl' } : null)}>
        <ThemeProvider value={{ ...base, colors: { ...base.colors, background: colors.background, card: colors.background, text: colors.ink, border: colors.line } }}>
          {ready ? <Pages /> : <LoadFailed />}
        </ThemeProvider>
        <ToastHost />
      </View>
    </GestureHandlerRootView>
  );
}

function Pages() {
  const { colors } = useTheme();
  const { size } = useLayout();
  const over = isWeb
    ? ({ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const)
    : ({ presentation: 'modal' } as const);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, title: 'افق' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="task/[id]" options={isWeb && size !== 'phone' ? over : undefined} />
      <Stack.Screen name="edit" options={over} />
      <Stack.Screen name="expense" options={over} />
      <Stack.Screen name="category" options={over} />
      <Stack.Screen name="settings" options={over} />
    </Stack>
  );
}

function LoadFailed() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }}>
      <Text variant="title" center>
        کارها باز نشدند
      </Text>
      <Text center color="inkSoft">
        {isWeb ? 'مرورگر اجازهٔ ذخیره روی این دستگاه را نداد. پنجرهٔ ناشناس را ببند و دوباره امتحان کن.' : 'خواندن حافظهٔ گوشی انجام نشد. چیزی پاک نشده است.'}
      </Text>
      <Button
        label="دوباره"
        onPress={() => {
          useData.setState({ failed: false });
          void loadData();
        }}
      />
    </View>
  );
}
