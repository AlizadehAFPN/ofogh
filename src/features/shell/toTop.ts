/** Touching the tab that is already open takes its page back to the top. */
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type RefObject } from 'react';

interface Scrolls {
  scrollTo: (to: { y: number; animated: boolean }) => void;
}

let open: RefObject<Scrolls | null> | null = null;

export const goToTop = () => open?.current?.scrollTo({ y: 0, animated: true });

/** The ref for the main scrolling part of a page. */
export function useToTop<T extends Scrolls>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useFocusEffect(
    useCallback(() => {
      open = ref;
      return () => {
        if (open === ref) open = null;
      };
    }, []),
  );
  return ref;
}
