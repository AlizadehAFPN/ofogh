/**
 * The picture this app is made of: a sun over two lines of hills. The sun stands high while a
 * deadline is far, sinks towards the ridge as it nears, and has set once it is past.
 * Everything is drawn from numbers, so it is sharp at any size, from a card's window to a page.
 */
import { memo, useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Sky } from '../theme/sky';

interface Props {
  width: number;
  height: number;
  sky: Sky;
  /** 1 at the top of the sky, 0 touching the ridge; null when it has set. */
  sun: number | null;
  /** Where the hills begin, as a part of the height. */
  horizon?: number;
  /** Where across the picture the sun stands (0 left, 1 right). By default it wanders as it sinks. */
  sunAt?: number;
  /** Its exact place in pixels, instead of `sun` and `sunAt`. */
  sunPoint?: { x: number; y: number };
  sunRadius?: number;
  /** Gives each picture its own hills. */
  seed?: number;
  /** The near hills, when they should run into what is below the picture. */
  ground?: string;
  /** Thin bands of cloud, for large pictures. */
  clouds?: boolean;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A soft line of hills from edge to edge, filled down to `bottom`. */
function hills(width: number, bottom: number, base: number, rise: number, waves: number, phase: number): string {
  const steps = Math.max(8, Math.round(width / 36));
  const y = (i: number) => {
    const t = (i / steps) * waves * Math.PI * 2;
    return base - rise * (0.62 * Math.sin(t + phase) + 0.38 * Math.sin(t * 1.9 + phase * 2.3));
  };
  const x = (i: number) => (i / steps) * width;
  let path = `M0 ${round(y(0))}`;
  for (let i = 0; i < steps; i++) {
    const middle = [(x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2];
    path += ` Q${round(x(i))} ${round(y(i))} ${round(middle[0])} ${round(middle[1])}`;
  }
  return `${path} L${width} ${round(y(steps))} V${round(bottom)} H0Z`;
}

/** The same scattered-looking stars every time. */
function stars(width: number, sky: number, count: number, seed: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    const b = Math.sin((i + 1) * 39.3467 + seed * 11.135) * 24634.6345;
    const c = a * 7 - Math.floor(a * 7);
    return { x: (a - Math.floor(a)) * width, y: (b - Math.floor(b)) * sky * 0.8 + 2, r: 0.6 + c * 0.8, o: 0.45 + c * 0.5 };
  });
}

export const SkyScene = memo(function SkyScene({
  width,
  height,
  sky,
  sun,
  horizon = 0.5,
  sunAt,
  sunPoint,
  sunRadius,
  seed = 0,
  ground = sky.ground,
  clouds,
}: Props) {
  const id = useId().replace(/\W/g, '');
  if (width <= 0) return null;
  const ridgeY = height * horizon;
  const r = sunRadius ?? Math.min(width, height) * 0.13;
  const lift = sun ?? 0;
  const x = sunPoint?.x ?? width * (sunAt ?? 0.68 - lift * 0.4);
  // Half behind the far ridge on the day itself.
  const y = sunPoint?.y ?? ridgeY + r * 0.25 - lift * (ridgeY + r * 0.25 - r * 1.9);
  const wide = width > 200;
  const waves = wide ? Math.min(2.6, 0.9 + width / 520) : 0.9;
  const rise = wide ? Math.min(18, height * 0.05) : height * 0.05;
  const phase = seed * 1.7;
  // From here down only the near hills show. Nothing is drawn behind them, or it would shine through at the edges.
  const covered = Math.min(height, ridgeY + rise * 2.8 + 1);
  const glow = r * (sun === null ? 4.4 : 3.6);

  return (
    <Svg width={width} height={height} pointerEvents="none" style={{ position: 'absolute', top: 0 }}>
      <Defs>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2={height} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={sky.top} />
          <Stop offset={horizon * 0.6} stopColor={sky.mid} />
          <Stop offset={Math.min(1, horizon * 1.12)} stopColor={sky.low} />
        </LinearGradient>
        <RadialGradient id={`${id}g`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={sky.sun} stopOpacity={sun === null ? 0.55 : 0.85} />
          <Stop offset="0.35" stopColor={sky.sun} stopOpacity={0.32} />
          <Stop offset="1" stopColor={sky.sun} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={covered} fill={`url(#${id}s)`} />
      {sun === null
        ? stars(width, ridgeY, wide ? 34 : 7, seed).map((s, i) => (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" fillOpacity={s.o} />
          ))
        : null}
      <Circle cx={x} cy={sun === null ? ridgeY + r : y} r={glow} fill={`url(#${id}g)`} />
      {sun === null ? null : <Circle cx={x} cy={y} r={r} fill={sky.sun} />}
      {clouds && sun !== null
        ? [
            [-1.9, 0.35, 5.2, 0.2],
            [0.5, 0.72, 3.4, 0.26],
            [-3.3, 1.35, 3.9, 0.14],
          ].map(([dx, dy, w, o]) => (
            <Rect
              key={dx}
              x={x + dx * r}
              y={y + dy * r}
              width={w * r}
              height={Math.max(2, r * 0.13)}
              rx={r * 0.07}
              fill={sky.low}
              fillOpacity={o * 3}
            />
          ))
        : null}
      <Path d={hills(width, covered, ridgeY, rise, waves, phase + 0.6)} fill={sky.ridge} />
      <Path d={hills(width, height, ridgeY + rise * 1.9, rise * 0.85, waves * 1.15, phase + 2.4)} fill={ground} />
    </Svg>
  );
});

/** A steady small number from an id, for `seed`. */
export function seedOf(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 997;
  return hash / 100;
}
