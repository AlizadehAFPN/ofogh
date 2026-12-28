import type { ReactNode } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';

import type { IconName } from '../icons.gen';
import { radius, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';
import { Touch } from './Touch';

export function Button({
  label,
  icon,
  onPress,
  kind = 'solid',
  disabled,
  busy,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: 'solid' | 'quiet' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const color = kind === 'solid' ? colors.onAction : kind === 'danger' ? colors.danger : colors.ink;
  const off = disabled || busy;
  return (
    <Touch
      onPress={onPress}
      disabled={off}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      hoverStyle={{ opacity: 0.88 }}
      style={[
        {
          minHeight: 50,
          borderRadius: radius.medium,
          paddingHorizontal: 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: kind === 'solid' ? colors.action : colors.sunken,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}>
      {busy ? <ActivityIndicator size="small" color={color} /> : icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text variant="strong" color={color} numberOfLines={1}>
        {label}
      </Text>
    </Touch>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  size = 44,
  color,
  background,
  disabled,
  style,
}: {
  icon: IconName;
  /** Read by screen readers. */
  label: string;
  onPress: () => void;
  size?: number;
  color?: string;
  background?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Touch
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      sink={0.9}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      hoverStyle={{ opacity: 0.8 }}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background ?? 'transparent',
          opacity: disabled ? 0.35 : 1,
        },
        style,
      ]}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={color ?? colors.ink} />
    </Touch>
  );
}

/** One of several choices in a row. */
export function Chip({
  label,
  icon,
  selected,
  onPress,
  count,
}: {
  label: string;
  icon?: (color: string) => ReactNode;
  selected: boolean;
  onPress: () => void;
  count?: string;
}) {
  const { colors } = useTheme();
  const color = selected ? colors.onAction : colors.inkSoft;
  return (
    <Touch
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={3}
      hoverStyle={selected ? undefined : { borderColor: colors.inkFaint }}
      style={{
        height: 38,
        borderRadius: radius.full,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? colors.action : colors.surface,
        borderWidth: 1,
        borderColor: selected ? colors.action : colors.line,
      }}>
      {icon?.(color)}
      <Text variant="label" color={color} numberOfLines={1}>
        {label}
      </Text>
      {count ? (
        <Text variant="small" color={selected ? colors.onAction : colors.inkFaint} style={{ opacity: selected ? 0.75 : 1 }}>
          {count}
        </Text>
      ) : null}
    </Touch>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors, dark } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', padding: 4, gap: 2, borderRadius: radius.medium, backgroundColor: colors.sunken }}>
      {options.map((option) => {
        const selected = option.value === value;
        const color = selected ? colors.ink : colors.inkSoft;
        return (
          <Touch
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => {
              haptics.tap();
              onChange(option.value);
            }}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 14,
              paddingHorizontal: 6,
              flexDirection: 'row',
              gap: 6,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? (dark ? '#374668' : colors.surface) : 'transparent',
            }}>
            {option.icon ? <Icon name={option.icon} size={16} color={color} /> : null}
            <Text variant={selected ? 'strong' : 'label'} color={color} style={{ fontSize: 13.5 }} numberOfLines={1}>
              {option.label}
            </Text>
          </Touch>
        );
      })}
    </View>
  );
}

export function Switch({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  const { colors, dark } = useTheme();
  const on = useDerivedValue(() => withTiming(value ? 1 : 0, { duration: 180 }));
  // In a right-to-left row the knob rests at the right and travels left.
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: -20 * on.get() }] }));
  return (
    <Touch
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      sink={0.95}
      onPress={() => {
        haptics.tap();
        onChange(!value);
      }}
      style={{
        width: 50,
        height: 30,
        borderRadius: 15,
        padding: 3,
        alignItems: 'flex-start',
        backgroundColor: value ? colors.action : dark ? colors.line : '#B9C7D6',
      }}>
      <Animated.View
        style={[{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? colors.onAction : '#FFFFFF' }, knob]}
      />
    </Touch>
  );
}
