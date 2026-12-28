import { useState } from 'react';
import { View } from 'react-native';

import { useSettings } from '@/data/settings';
import { useToday } from '@/lib/clock';
import { dayNumber, daysBetween, dayWithWeekday, monthOf, otherCalendar, type DayKey } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { radius, skyFor, Text, Touch, useTheme } from '@/ui';

import { MonthGrid, MonthHeader } from './MonthView';

/**
 * Picks a day. Under each coming day runs the colour a deadline on it would have, so the month
 * itself shows how far is far.
 */
export function DatePicker({ value, onChange, colored = true, latest }: { value: DayKey; onChange: (day: DayKey) => void; colored?: boolean; latest?: DayKey }) {
  const { colors, dark } = useTheme();
  const calendar = useSettings((s) => s.calendar);
  const today = useToday();
  const [shown, setShown] = useState({ value, month: monthOf(value, calendar) });
  // Picking another day from outside (a shortcut) turns to its month.
  if (shown.value !== value || shown.month.calendar !== calendar) setShown({ value, month: monthOf(value, calendar) });

  return (
    <View style={{ gap: 12, padding: 14, borderRadius: radius.large, backgroundColor: colors.surface }}>
      <MonthHeader month={shown.month} onChange={(month) => setShown({ value, month })} />
      <MonthGrid
        month={shown.month}
        renderDay={(day) => {
          const days = daysBetween(today, day);
          const selected = day === value;
          const off = latest !== undefined && day > latest;
          const fill = colored ? skyFor(days, false).accent : colors.action;
          const ink = selected ? (colored ? '#FFFFFF' : colors.onAction) : days < 0 && colored ? colors.inkFaint : colors.ink;
          return (
            <Touch
              onPress={() => {
                haptics.tap();
                onChange(day);
              }}
              disabled={off}
              accessibilityLabel={`${dayWithWeekday(day, calendar, today)}${days === 0 ? '، امروز' : ''}`}
              accessibilityState={{ selected, disabled: off }}
              sink={0.9}
              hoverStyle={selected ? undefined : { backgroundColor: colors.sunken }}
              style={{
                height: 46,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? fill : 'transparent',
                borderWidth: 1.5,
                borderColor: days === 0 && !selected ? colors.inkFaint : 'transparent',
                opacity: off ? 0.3 : 1,
              }}>
              <Text variant={selected || days === 0 ? 'strong' : 'label'} center color={ink} maxFontSizeMultiplier={1.1} style={{ fontSize: 15.5, lineHeight: 21 }}>
                {dayNumber(day, calendar)}
              </Text>
              <Text variant="small" center color={selected ? ink : colors.inkFaint} maxFontSizeMultiplier={1} style={{ fontSize: 9.5, lineHeight: 13 }}>
                {dayNumber(day, otherCalendar(calendar))}
              </Text>
              {colored && days >= 0 && !selected ? (
                <View style={{ position: 'absolute', bottom: 1, width: 16, height: 3, borderRadius: 2, backgroundColor: skyFor(days, dark).accent }} />
              ) : null}
            </Touch>
          );
        }}
      />
    </View>
  );
}
