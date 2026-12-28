/** A month as a grid, in either calendar. What a day looks like is up to whoever draws it. */
import type { ReactNode } from 'react';
import { View } from 'react-native';

import {
  firstDayOf,
  lastDayOf,
  monthGrid,
  monthName,
  monthOf,
  monthTitle,
  otherCalendar,
  shiftMonth,
  weekdayHeaders,
  type DayKey,
  type MonthRef,
} from '@/lib/dates';
import { faDigits } from '@/lib/format';
import { IconButton, Text, useTheme } from '@/ui';

/** What the month is called in the other calendar: «دسامبر – ژانویه ۲۰۲۷». */
function otherName(month: MonthRef): string {
  const other = otherCalendar(month.calendar);
  const from = monthOf(firstDayOf(month), other);
  const to = monthOf(lastDayOf(month), other);
  return from.month === to.month ? monthTitle(from) : `${monthName(from)} – ${monthName(to)} ${faDigits(to.year)}`;
}

export function MonthHeader({ month, onChange, children }: { month: MonthRef; onChange: (month: MonthRef) => void; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
        <Text variant="title" role="heading" style={{ fontSize: 22, lineHeight: 32 }}>
          {monthTitle(month)}
        </Text>
        <Text variant="small" color="inkFaint">
          {otherName(month)}
        </Text>
      </View>
      {children}
      <IconButton icon="previous" label="ماه قبل" onPress={() => onChange(shiftMonth(month, -1))} size={40} background={colors.sunken} color={colors.inkSoft} />
      <IconButton icon="forward" label="ماه بعد" onPress={() => onChange(shiftMonth(month, 1))} size={40} background={colors.sunken} color={colors.inkSoft} />
    </View>
  );
}

export function MonthGrid({ month, gap = 4, fullNames = false, renderDay }: { month: MonthRef; gap?: number; fullNames?: boolean; renderDay: (day: DayKey) => ReactNode }) {
  return (
    <View style={{ gap }}>
      <View style={{ flexDirection: 'row', gap }}>
        {weekdayHeaders(month.calendar).map(({ initial, name }) => (
          <View key={name} style={{ flex: 1 }}>
            <Text variant="small" center color="inkFaint" accessibilityLabel={name}>
              {fullNames ? name : initial}
            </Text>
          </View>
        ))}
      </View>
      {monthGrid(month).map((week, i) => (
        <View key={i} style={{ flexDirection: 'row', gap }}>
          {week.map((day, j) => (
            <View key={day ?? j} style={{ flex: 1 }}>
              {day ? renderDay(day) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
