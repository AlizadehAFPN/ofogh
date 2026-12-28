import { useCallback, useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

// Days are felt in proportion: from 30 to 20 is a small step, from 3 to 0 a long way.
const squash = (days: number) => Math.sign(days) * Math.log(1 + Math.abs(days));
const expand = (v: number) => Math.sign(v) * (Math.exp(Math.abs(v)) - 1);

/**
 * Follows a number of days smoothly, like a time-lapse: pick another date and the sun travels
 * there through every colour between. `from` is where it starts when it first appears.
 */
export function useTimeLapse(days: number, { from = days, duration = 750 }: { from?: number; duration?: number } = {}): number {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? days : from);
  const current = useRef(shown);

  useEffect(() => {
    const show = (value: number) => {
      current.current = value;
      setShown(value);
    };
    const start = current.current;
    if (start === days) return;
    if (still) return show(days);
    const began = performance.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - began) / duration);
      const eased = 1 - (1 - t) ** 3;
      // Steps of a twentieth of a day keep the colour cache small.
      show(t === 1 ? days : Math.round(expand(squash(start) + (squash(days) - squash(start)) * eased) * 20) / 20);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A page in the background gets no frames; it must still end in the right place.
    const end = setTimeout(() => show(days), duration + 120);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [days, duration, still]);

  return shown;
}

/** The measured width of a view: `[width, onLayout]`, 0 until it is known. */
export function useWidth(initial = 0): [number, (e: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(initial);
  const onLayout = useCallback((e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)), []);
  return [width, onLayout];
}
