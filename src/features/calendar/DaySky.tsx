/** The sky of one day in the calendar, with a sun for each open task due on it (up to three). */
import { memo, useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { skyFor, sunHeight } from '@/ui';

const MOST = 3;

export const DaySky = memo(function DaySky({
  width,
  height,
  ridge,
  days,
  suns,
  dark,
}: {
  width: number;
  height: number;
  /** Where the hills begin, from the top. */
  ridge: number;
  days: number;
  /** For each task, whether it can only be done on that day: such a sun wears a ring. */
  suns: readonly boolean[];
  dark: boolean;
}) {
  const id = useId().replace(/\W/g, '');
  if (width <= 0) return null;
  const sky = skyFor(days, dark);
  const shown = suns.slice(0, MOST);
  const r = Math.min(6.5, width / 9);
  const y = days < 0 ? ridge * 0.5 : ridge + 1 - sunHeight(days) * (ridge - r - 4);
  const gap = Math.min(r * 3.4, width / (shown.length + 0.6));
  return (
    <Svg width={width} height={height} pointerEvents="none" style={{ position: 'absolute', top: 0 }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2={height} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={sky.top} />
          <Stop offset={(ridge / height) * 0.55} stopColor={sky.mid} />
          <Stop offset={ridge / height} stopColor={sky.low} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={ridge + 2} fill={`url(#${id})`} />
      {shown.map((exact, i) => {
        const x = width / 2 + (i - (shown.length - 1) / 2) * gap;
        return days < 0 ? (
          // Its sun has set; a star is left.
          <Circle key={i} cx={x} cy={y} r={1.8} fill="#FFFFFF" />
        ) : (
          <Circle key={`${i}${exact}`} cx={x} cy={y} r={exact ? r * 0.72 : r} fill={sky.sun} stroke={sky.sun} strokeWidth={exact ? r * 1.15 : 0} strokeOpacity={0.45} />
        );
      })}
      <Path d={`M0 ${ridge + 1} Q${width * 0.3} ${ridge - 4} ${width * 0.55} ${ridge + 1} T${width} ${ridge} V${height} H0Z`} fill={sky.ground} />
    </Svg>
  );
});
