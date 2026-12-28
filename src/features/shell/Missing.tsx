import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { closeDialog } from '@/ui';

/** What a page was about is gone (deleted here or on another device): go back to where it was opened from. */
export function Missing() {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    // A page that is closing by itself after a deletion is given the chance to.
    const timer = setTimeout(closeDialog, 400);
    return () => clearTimeout(timer);
  }, [focused]);
  return null;
}
