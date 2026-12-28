/** The current time for screens: it moves every half minute, and at once when the app is come back to. */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { dayKey, type DayKey } from './dates';

const TICK = 30_000;

let now = Date.now();
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!stop) {
    const timer = setInterval(tick, TICK);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    stop = () => {
      clearInterval(timer);
      appState.remove();
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = null;
    }
  };
}

export const useNow = (): number => useSyncExternalStore(subscribe, () => now, () => now);

/** Changes only at midnight, so what depends on the day alone does not render every half minute. */
export const useToday = (): DayKey => useSyncExternalStore(subscribe, () => dayKey(now), () => dayKey(now));
