import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TouchProps extends Omit<PressableProps, 'style' | 'children'> {
  /** How far it sinks when pressed; 1 for not at all. */
  sink?: number;
  style?: StyleProp<ViewStyle>;
  /** Added while the mouse is over it. */
  hoverStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** Anything that can be pressed: it sinks a little under the finger and springs back. */
export function Touch({ sink = 0.97, style, hoverStyle, disabled, children, ...props }: TouchProps) {
  const down = useSharedValue(0);
  const still = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - sink) * down.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      {...props}
      onPressIn={(e) => {
        if (!still) down.set(withTiming(1, { duration: 80 }));
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.set(withSpring(0, { damping: 14, stiffness: 320 }));
        props.onPressOut?.(e);
      }}
      onHoverIn={(e) => {
        setHovered(true);
        props.onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setHovered(false);
        props.onHoverOut?.(e);
      }}
      style={[style, hovered && !disabled && hoverStyle, animated]}>
      {children}
    </AnimatedPressable>
  );
}
