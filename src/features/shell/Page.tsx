/** A main page other than the first: its title, what can be done on it, and one scrolling column. */
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentRef, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text, useInsets, useLayout, useTheme } from '@/ui';

import { useToTop } from './toTop';

export function Page({ title, actions, aside, children }: { title: string; actions?: ReactNode; /** Stands beside the page on a wide screen, under it on others. */ aside?: ReactNode; children: ReactNode }) {
  const { colors, dark } = useTheme();
  const { size, gutter } = useLayout();
  const insets = useInsets();
  const focused = useIsFocused();
  const scroller = useToTop<ComponentRef<typeof ScrollView>>();
  const beside = size === 'desktop' && aside !== undefined;
  const top = insets.top + (size === 'phone' ? 10 : 26);
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      {focused ? <StatusBar style={dark ? 'light' : 'dark'} animated /> : null}
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top, paddingBottom: 48, paddingHorizontal: gutter, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 980, gap: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
            <Text variant="hero" role="heading" style={{ flex: 1 }}>
              {title}
            </Text>
            {actions}
          </View>
          {children}
          {beside ? null : aside}
        </View>
      </ScrollView>
      {beside ? (
        <ScrollView
          style={{ flexGrow: 0, width: 412, borderStartWidth: 1, borderStartColor: colors.line }}
          contentContainerStyle={{ paddingTop: top + 6, paddingHorizontal: 20, paddingBottom: 48 }}>
          {aside}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** What a page says while there is nothing on it yet. */
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', alignSelf: 'center', gap: 8, maxWidth: 400, paddingVertical: 40, paddingHorizontal: 12 }}>
      <Text variant="title" center>
        {title}
      </Text>
      <Text center color="inkSoft">
        {text}
      </Text>
      {children ? <View style={{ alignSelf: 'stretch', paddingTop: 14 }}>{children}</View> : null}
    </View>
  );
}
