/** The month: every day something is due has its own sky. Touching a day lists what it holds. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { Task } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useData } from '@/data/store';
import { Empty, Page } from '@/features/shell/Page';
import { openTaskPage } from '@/features/shell/selection';
import { useCategoryOf, useExpensesByTask } from '@/features/tasks/hooks';
import { dueBetween, soonestFirst } from '@/features/tasks/sections';
import { TaskCard } from '@/features/tasks/TaskCard';
import { useToday } from '@/lib/clock';
import { dayNumber, daysBetween, dayText, dayWithWeekday, firstDayOf, lastDayOf, monthName, monthOf, otherCalendar, type DayKey, type MonthRef } from '@/lib/dates';
import { faNumber } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { Button, Chip, Icon, IconButton, radius, Text, Touch, useLayout, useTheme, useWidth } from '@/ui';

import { DaySky } from './DaySky';
import { MonthGrid, MonthHeader } from './MonthView';

const openFirst = (a: Task, b: Task) => Number(a.completedAt !== null) - Number(b.completedAt !== null) || soonestFirst(a, b);

export function CalendarScreen() {
  const { colors } = useTheme();
  const { size } = useLayout();
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const tasks = useData((s) => s.tasks);
  const [width, onLayout] = useWidth();

  // With no day chosen (after turning the page) the whole month is listed.
  const [shown, setShown] = useState<{ month: MonthRef; day: DayKey | null }>({ month: monthOf(today, calendar), day: today });
  if (shown.month.calendar !== calendar) setShown({ month: monthOf(shown.day ?? firstDayOf(shown.month), calendar), day: shown.day });
  const { month, day } = shown;

  const inMonth = dueBetween(tasks, firstDayOf(month), lastDayOf(month));
  const thisMonth = monthOf(today, calendar);
  const away = thisMonth.year !== month.year || thisMonth.month !== month.month;

  const phone = size === 'phone';
  const gap = phone ? 5 : 8;
  const padding = phone ? 12 : 20;
  const cell = width > 0 ? (width - padding * 2 - gap * 6) / 7 : 0;

  return (
    <Page title="تقویم" aside={<DayList day={day} month={month} tasks={inMonth} />}>
      <View onLayout={onLayout} style={{ gap: 14, padding, borderRadius: radius.large, backgroundColor: colors.surface }}>
        <MonthHeader month={month} onChange={(next) => setShown({ month: next, day: null })}>
          {away || day !== today ? <Chip label="امروز" selected={false} onPress={() => setShown({ month: thisMonth, day: today })} /> : null}
        </MonthHeader>
        <MonthGrid
          month={month}
          gap={gap}
          fullNames={cell > 76}
          renderDay={(key) => (
            <DayCell
              day={key}
              tasks={inMonth.filter((t) => t.due === key)}
              width={cell}
              selected={key === day}
              onPress={() => {
                haptics.tap();
                setShown({ month, day: key === day ? null : key });
              }}
            />
          )}
        />
        <Legend />
      </View>
    </Page>
  );
}

function DayCell({ day, tasks, width, selected, onPress }: { day: DayKey; tasks: Task[]; width: number; selected: boolean; onPress: () => void }) {
  const { colors, dark } = useTheme();
  const calendar = useSettings((s) => s.calendar);
  const today = useToday();
  const days = daysBetween(today, day);
  const open = tasks.filter((t) => t.completedAt === null).sort(soonestFirst);
  const done = tasks.length - open.length;
  const roomy = width > 76;
  const height = roomy ? 104 : 66;
  const ridge = roomy ? 42 : 27;
  const lit = open.length > 0;
  const ink = lit ? '#FFFFFF' : days < 0 ? colors.inkFaint : colors.ink;
  const quiet = lit ? 'rgba(255, 255, 255, 0.8)' : colors.inkFaint;
  const isToday = days === 0;

  return (
    <Touch
      onPress={onPress}
      sink={0.94}
      accessibilityLabel={`${dayWithWeekday(day, calendar, today)}${isToday ? '، امروز' : ''}${open.length ? `، ${faNumber(open.length)} کار` : ''}${done ? `، ${faNumber(done)} انجام‌شده` : ''}`}
      accessibilityState={{ selected }}
      hoverStyle={lit || selected ? undefined : { backgroundColor: colors.sunken }}
      style={{
        height,
        borderRadius: roomy ? 18 : 14,
        overflow: 'hidden',
        backgroundColor: isToday && !lit ? colors.sunken : 'transparent',
        boxShadow: selected ? `0 0 0 2px ${colors.surface}, 0 0 0 4.5px ${colors.ink}` : undefined,
      }}>
      {lit ? <DaySky width={Math.ceil(width)} height={height} ridge={ridge} days={days} suns={open.map((t) => t.mode === 'on')} dark={dark} /> : null}
      <View style={{ position: 'absolute', start: 0, end: 0, bottom: 0, top: lit || roomy ? ridge : 0, alignItems: 'center', justifyContent: 'center', paddingBottom: isToday && lit && !roomy ? 5 : 0 }}>
        <View style={roomy ? { flexDirection: 'row', alignItems: 'baseline', gap: 5 } : { alignItems: 'center' }}>
          <Text variant={lit || isToday || selected ? 'strong' : 'label'} center color={ink} maxFontSizeMultiplier={1.1} style={{ fontSize: roomy ? 18 : 15.5, lineHeight: roomy ? 26 : 20 }}>
            {dayNumber(day, calendar)}
          </Text>
          <Text variant="small" center color={quiet} maxFontSizeMultiplier={1} style={{ fontSize: roomy ? 11 : 9.5, lineHeight: 13 }}>
            {dayNumber(day, otherCalendar(calendar))}
          </Text>
        </View>
        {roomy && lit ? (
          <Text variant="small" center color="#FFFFFF" numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 11, lineHeight: 17, alignSelf: 'stretch', paddingHorizontal: 7 }}>
            {open.length > 1 ? `${faNumber(open.length)} کار` : open[0].title}
          </Text>
        ) : null}
      </View>
      {done > 0 && !lit ? (
        <View style={{ position: 'absolute', top: roomy ? 16 : 5, start: 0, end: 0, alignItems: 'center' }}>
          <Icon name="check" size={roomy ? 14 : 9} color={colors.inkFaint} />
        </View>
      ) : null}
      {isToday ? <View style={{ position: 'absolute', bottom: 3, alignSelf: 'center', width: 14, height: 2.5, borderRadius: 2, backgroundColor: lit ? '#FFFFFF' : colors.ink }} /> : null}
    </Touch>
  );
}

function Legend() {
  const { colors } = useTheme();
  const items = [
    [<View key="by" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.inkFaint }} />, 'تا آن روز'],
    [<View key="on" style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.inkFaint }} />, 'فقط همان روز'],
    [<Icon key="done" name="check" size={11} color={colors.inkFaint} />, 'انجام‌شده'],
  ] as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2, justifyContent: 'center' }}>
      {items.map(([mark, label]) => (
        <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {mark}
          <Text variant="small" color="inkFaint">
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function DayList({ day, month, tasks }: { day: DayKey | null; month: MonthRef; tasks: Task[] }) {
  const { colors } = useTheme();
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const expensesOf = useExpensesByTask();
  const categoryOf = useCategoryOf();
  const listed = (day === null ? tasks : tasks.filter((t) => t.due === day)).sort(openFirst);
  const add = day !== null && day >= today ? () => router.push({ pathname: '/edit', params: { due: day } }) : null;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
        <View style={{ flex: 1 }}>
          <Text variant="title" role="heading" style={{ fontSize: 21, lineHeight: 32 }}>
            {day === null ? `همهٔ ${monthName(month)}` : day === today ? 'امروز' : dayWithWeekday(day, calendar, today)}
          </Text>
          <Text variant="small" color="inkFaint">
            {day === null ? `${faNumber(tasks.length)} کار` : `${day === today ? `${dayWithWeekday(day, calendar, today)}، ` : ''}${dayText(day, otherCalendar(calendar))}`}
          </Text>
        </View>
        {add && listed.length > 0 ? <IconButton icon="plus" label="کار تازه برای این روز" onPress={add} background={colors.sunken} /> : null}
      </View>
      <Animated.View key={day ?? 'month'} entering={FadeIn.duration(180)} style={{ gap: 10 }}>
        {listed.map((task) => (
          <TaskCard key={task.id} task={task} category={categoryOf(task.categoryId)} expenses={expensesOf(task.id)} onOpen={openTaskPage} />
        ))}
        {listed.length === 0 ? (
          <Empty title={day === null ? 'ماهِ خلوت' : 'روزِ خالی'} text={day === null ? 'مهلت هیچ کاری در این ماه نیست.' : 'مهلت هیچ کاری این روز نیست.'}>
            {add ? <Button kind="quiet" icon="plus" label="کار تازه برای این روز" onPress={add} style={{ backgroundColor: colors.surface }} /> : null}
          </Empty>
        ) : null}
      </Animated.View>
    </View>
  );
}
