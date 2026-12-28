/** A short message at the bottom, often with a way back: deleting and finishing never ask first. */
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { create } from 'zustand';

import type { IconName } from '../icons.gen';
import { radius, useInsets, useLayout, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touch } from './Touch';

interface Message {
  id: number;
  text: string;
  icon?: IconName;
  undo?: () => void;
}

const useToast = create<{ message: Message | null }>()(() => ({ message: null }));
let lastId = 0;

export function toast(text: string, options: { icon?: IconName; undo?: () => void } = {}): void {
  useToast.setState({ message: { id: ++lastId, text, ...options } });
}

const hide = () => useToast.setState({ message: null });

export function ToastHost() {
  const message = useToast((s) => s.message);
  const { colors } = useTheme();
  const { size } = useLayout();
  const insets = useInsets();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, message.undo ? 8000 : 3500);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', start: 16, end: 16, bottom: insets.bottom + (size === 'phone' ? 92 : 28), alignItems: 'center' }}>
      <Animated.View
        key={message.id}
        entering={FadeInDown.duration(220)}
        exiting={FadeOutDown.duration(160)}
        accessibilityLiveRegion="polite"
        role="status"
        style={{
          maxWidth: 480,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingStart: 18,
          paddingEnd: message.undo ? 8 : 18,
          minHeight: 52,
          borderRadius: radius.medium,
          backgroundColor: colors.action,
          boxShadow: '0 10px 30px rgba(5, 12, 28, 0.28)',
        }}>
        {message.icon ? <Icon name={message.icon} size={18} color={colors.onAction} /> : null}
        <Text variant="label" color={colors.onAction} style={{ flexShrink: 1, paddingVertical: 10 }}>
          {message.text}
        </Text>
        {message.undo ? (
          <Touch
            onPress={() => {
              message.undo?.();
              hide();
            }}
            style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 12, height: 40, borderRadius: 13 }}
            hoverStyle={{ opacity: 0.8 }}>
            <Icon name="undo" size={15} color={colors.onAction} />
            <Text variant="strong" color={colors.onAction} style={{ fontSize: 13.5 }}>
              برگردان
            </Text>
          </Touch>
        ) : null}
      </Animated.View>
    </View>
  );
}
