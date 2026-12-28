/** Choices kept on this device; they do not sync. */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CalendarKind } from '@/lib/dates';
import type { Currency } from '@/lib/money';

import { kv } from './kv';

export type ThemeChoice = 'system' | 'light' | 'dark';

interface Settings {
  theme: ThemeChoice;
  /** The calendar shown first; the other one stands beside it, smaller. */
  calendar: CalendarKind;
  /** What a new expense starts with: the default, then whatever was used last. */
  currency: Currency;
  reminders: boolean;
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      theme: 'system',
      calendar: 'jalali',
      currency: 'IRT',
      reminders: false,
      set: (patch) => set(patch),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => kv),
      partialize: ({ theme, calendar, currency, reminders }) => ({ theme, calendar, currency, reminders }),
    },
  ),
);

// Otherwise the next choice made here would bring the old ones of this tab back.
kv.onOtherTab((key) => {
  if (key === 'settings') void useSettings.persist.rehydrate();
});
