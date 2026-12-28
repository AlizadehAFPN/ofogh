/**
 * A page that opens over the others: a sheet on a phone, a window in the middle of a wide screen.
 * On a phone the system draws the sheet (see the Stack in src/app/_layout.tsx); in the browser it is drawn here.
 */
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { Dimensions, Keyboard, Platform, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, SlideInDown } from 'react-native-reanimated';

import { isWeb, radius, useInsets, useLayout, useTheme } from '../theme';
import { IconButton } from './Controls';
import { Text } from './Text';
import { ToastHost } from './Toast';

export function closeDialog(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** In the browser: a window over the page it was opened from; on a narrow screen it comes up from the bottom. */
export function Window({ label, dirty = false, height: wanted, children }: { label: string; dirty?: boolean; height?: number; children: ReactNode }) {
  const { colors } = useTheme();
  const { size, height } = useLayout();
  const phone = size === 'phone';

  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !dirty) {
        e.preventDefault();
        closeDialog();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dirty]);

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      style={{ flex: 1, alignItems: 'center', justifyContent: phone ? 'flex-end' : 'center', backgroundColor: colors.scrim }}>
      <Pressable
        onPress={dirty ? undefined : closeDialog}
        tabIndex={-1}
        accessibilityLabel="بستن"
        style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, cursor: 'auto' as ViewStyle['cursor'] }}
      />
      <Animated.View
        entering={phone ? SlideInDown.duration(280) : FadeInDown.duration(220)}
        role="dialog"
        aria-modal
        aria-label={label}
        style={{
          width: '100%',
          maxWidth: phone ? undefined : 560,
          height: wanted === undefined ? undefined : Math.min(wanted, height * 0.92),
          maxHeight: phone ? height - 28 : height * 0.92,
          backgroundColor: colors.background,
          overflow: 'hidden',
          borderTopLeftRadius: radius.large,
          borderTopRightRadius: radius.large,
          borderBottomLeftRadius: phone ? 0 : radius.large,
          borderBottomRightRadius: phone ? 0 : radius.large,
          boxShadow: '0 24px 80px rgba(3, 8, 20, 0.35)',
        }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export function Dialog({
  title,
  header,
  footer,
  dirty = false,
  children,
}: {
  title: string;
  header?: ReactNode;
  footer?: ReactNode;
  /** Something was typed: only the close button leaves, not a stray touch beside the window. */
  dirty?: boolean;
  children: ReactNode;
}) {
  const { colors, dark } = useTheme();
  const insets = useInsets();

  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: 22, paddingEnd: 12, paddingTop: 14, paddingBottom: 8 }}>
        <Text variant="title" role="heading" style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </Text>
        <IconButton icon="close" label="بستن" onPress={closeDialog} size={40} background={colors.sunken} color={colors.inkSoft} />
      </View>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        // A window is as high as what it holds; a sheet fills the screen, its button at the bottom.
        style={{ flexGrow: isWeb ? 0 : 1, flexShrink: 1 }}
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 8, paddingBottom: footer ? 20 : 28 + insets.bottom, gap: 24 }}>
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            paddingHorizontal: 22,
            paddingTop: 12,
            paddingBottom: Math.max(16, insets.bottom),
            borderTopWidth: 1,
            borderTopColor: colors.line,
          }}>
          {footer}
        </View>
      ) : null}
    </>
  );

  if (!isWeb) {
    return (
      <Sheet>
        <Stack.Screen options={{ gestureEnabled: !dirty }} />
        {/* An iPhone shows the page behind, on black, above the sheet. */}
        <StatusBar style={Platform.OS === 'ios' || dark ? 'light' : 'dark'} />
        {body}
        <ToastHost />
      </Sheet>
    );
  }

  return (
    <Window label={title} dirty={dirty}>
      {body}
    </Window>
  );
}

const IPAD_SHEET_TOP = 36;

/**
 * On a phone: what the system's sheet holds, kept clear of the keyboard. KeyboardAvoidingView cannot
 * do it here: an iPhone's sheet starts below the top of the screen, and Android may or may not have
 * made the window smaller already.
 */
function Sheet({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useInsets();
  const [height, setHeight] = useState(0);
  const keyboard = useKeyboardHeight();

  // Over the keyboard the room for the home bar is not needed.
  const spare = Math.max(0, insets.bottom - 14);
  let covered = 0;
  if (keyboard > 0 && height > 0) {
    const screen = Dimensions.get('screen').height;
    // Where the sheet starts. An iPhone's always reaches the bottom of the screen; an iPad's may not,
    // but moves up below the status bar when the keyboard opens.
    const top = Platform.OS !== 'ios' ? 0 : Platform.isPad ? Math.min(screen - height, IPAD_SHEET_TOP) : screen - height;
    // The height Android reports for the keyboard leaves out the navigation bar below it.
    const bar = Platform.OS === 'android' ? insets.bottom : 0;
    covered = Math.max(0, top + height - (screen - keyboard - bar) - spare);
  }
  return (
    <View
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      style={{ flex: 1, backgroundColor: colors.background, paddingTop: Platform.OS === 'android' ? insets.top : 0, paddingBottom: covered }}>
      {children}
    </View>
  );
}

function useKeyboardHeight(): number {
  const [height, setHeight] = useState(() => Keyboard.metrics()?.height ?? 0);
  useEffect(() => {
    const listeners =
      Platform.OS === 'ios'
        ? [
            // Also comes when it closes (it is then below the screen) and when its height changes.
            Keyboard.addListener('keyboardWillChangeFrame', (e) => {
              Keyboard.scheduleLayoutAnimation(e);
              setHeight(Math.max(0, Dimensions.get('screen').height - e.endCoordinates.screenY));
            }),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height)),
            Keyboard.addListener('keyboardDidHide', () => setHeight(0)),
          ];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  return height;
}

/** A titled part of a dialog or page. */
export function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 26 }}>
        <Text variant="strong" color="inkSoft" role="heading" style={{ flex: 1, fontSize: 14 }}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}
