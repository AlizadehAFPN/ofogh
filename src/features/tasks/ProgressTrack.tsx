import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

/** Up to this many parts are drawn one by one; more become one bar. */
const COUNTABLE = 15;

/** How much of a counted task is done. The text beside it gives the exact figures. */
export function ProgressTrack({
  done,
  total,
  fill,
  track,
  height = 7,
  style,
}: {
  done: number;
  total: number;
  fill: string;
  track: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={[{ flexDirection: 'row', gap: total <= COUNTABLE ? 3 : 0, height }, style]}>
      {total <= COUNTABLE ? (
        Array.from({ length: total }, (_, i) => (
          <View key={i} style={{ flex: 1, borderRadius: height / 2, backgroundColor: i < done ? fill : track }} />
        ))
      ) : (
        <Bar ratio={done / total} fill={fill} track={track} height={height} />
      )}
    </View>
  );
}

function Bar({ ratio, fill, track, height }: { ratio: number; fill: string; track: string; height: number }) {
  const animated = useAnimatedStyle(() => ({ width: `${withSpring(ratio * 100, { damping: 20, stiffness: 180 })}%` }));
  return (
    <View style={{ flex: 1, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height, minWidth: ratio > 0 ? height : 0, borderRadius: height / 2, backgroundColor: fill }, animated]} />
    </View>
  );
}
