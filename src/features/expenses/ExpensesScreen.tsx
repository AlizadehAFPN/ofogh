/** What was spent: per currency, on what, and day by day. Money is always in plain ink; colour is for time. */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import type { Expense } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useData } from '@/data/store';
import { MonthHeader } from '@/features/calendar/MonthView';
import { Empty, Page } from '@/features/shell/Page';
import { openTaskPage } from '@/features/shell/selection';
import { newTask } from '@/features/shell/Shell';
import { useToday } from '@/lib/clock';
import { dayWithWeekday, monthOf, type MonthRef } from '@/lib/dates';
import { faNumber } from '@/lib/format';
import { amountText, currencyName, moneyText } from '@/lib/money';
import { bigNumber, Button, CategoryIcon, Icon, radius, Segmented, Text, Touch, useTheme } from '@/ui';

import { byDay, summarize, type CurrencySummary, type Share } from './summary';

type Span = 'month' | 'all';
type By = 'category' | 'task';

const newExpense = () => router.push('/expense');
/** Bars shown before the rest is asked for. */
const BARS = 6;
const DAYS = 20;

export function ExpensesScreen() {
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const expenses = useData((s) => s.expenses);
  const tasks = useData((s) => s.tasks);
  const categories = useData((s) => s.categories);

  const [span, setSpan] = useState<Span>('month');
  const [by, setBy] = useState<By>('category');
  const [chosen, setMonth] = useState<MonthRef>(() => monthOf(today, calendar));
  // Switching the main calendar in the settings brings this page back to the current month.
  const month = chosen.calendar === calendar ? chosen : monthOf(today, calendar);

  if (expenses.length === 0) {
    return (
      <Page title="هزینه‌ها">
        <Empty title="هنوز خرجی ثبت نشده" text="برای هر کار می‌توانی هر چند هزینه که داشت بنویسی؛ جمعش اینجا، ماه‌به‌ماه و به تفکیک ارز می‌آید.">
          {tasks.length > 0 ? <Button icon="plus" label="ثبت هزینه" onPress={newExpense} /> : <Button icon="plus" label="اول یک کار بساز" onPress={newTask} />}
        </Empty>
      </Page>
    );
  }

  const taskOf = new Map(tasks.map((t) => [t.id, t]));
  const categoryOf = new Map(categories.map((c) => [c.id, c]));
  const inSpan = span === 'all' ? expenses : expenses.filter((e) => sameMonth(monthOf(e.day, calendar), month));
  const summaries = summarize(inSpan, (e) => {
    if (by === 'task') return taskOf.has(e.taskId) ? e.taskId : null;
    const id = taskOf.get(e.taskId)?.categoryId ?? null;
    return id !== null && categoryOf.has(id) ? id : null;
  });

  const nameOf = (key: string | null) =>
    by === 'task' ? ((key && taskOf.get(key)?.title) ?? 'کار پاک‌شده') : ((key && categoryOf.get(key)?.name) ?? 'بدون دسته');

  return (
    <Page
      title="هزینه‌ها"
      actions={<Button icon="plus" label="ثبت هزینه" onPress={newExpense} style={{ minHeight: 44, paddingHorizontal: 16 }} />}
      aside={inSpan.length > 0 ? <Days key={span === 'all' ? 'all' : `${month.year}-${month.month}`} expenses={inSpan} titleOf={(e) => taskOf.get(e.taskId)?.title ?? 'کار پاک‌شده'} /> : null}>
      <View style={{ gap: 16 }}>
        <Segmented
          label="بازه"
          options={[
            { value: 'month', label: 'ماه به ماه' },
            { value: 'all', label: 'از اول تا حالا' },
          ]}
          value={span}
          onChange={setSpan}
        />
        {span === 'month' ? <MonthHeader month={month} onChange={setMonth} /> : null}
      </View>

      {summaries.length === 0 ? (
        <Empty title="این ماه خرجی نداشتی" text="با فلش‌ها به ماه‌های دیگر برو." />
      ) : (
        <View style={{ gap: 14 }}>
          {summaries.map((summary) => (
            <Summary
              key={summary.currency}
              summary={summary}
              nameOf={nameOf}
              iconOf={(key) => (by === 'category' && key ? (categoryOf.get(key)?.icon ?? null) : null)}
              withIcons={by === 'category'}
              onOpen={by === 'task' ? (key) => key && taskOf.has(key) && openTaskPage(taskOf.get(key)!) : undefined}
              choice={summary === summaries[0] ? <ByChoice value={by} onChange={setBy} /> : null}
            />
          ))}
        </View>
      )}
    </Page>
  );
}

const ByChoice = ({ value, onChange }: { value: By; onChange: (by: By) => void }) => (
  <View style={{ width: 168 }}>
    <Segmented
      label="به تفکیک"
      options={[
        { value: 'category', label: 'دسته‌ها' },
        { value: 'task', label: 'کارها' },
      ]}
      value={value}
      onChange={onChange}
    />
  </View>
);

const sameMonth = (a: MonthRef, b: MonthRef) => a.year === b.year && a.month === b.month;

function Summary({
  summary: { currency, total, count, shares },
  nameOf,
  iconOf,
  withIcons,
  onOpen,
  choice,
}: {
  summary: CurrencySummary;
  nameOf: (key: string | null) => string;
  iconOf: (key: string | null) => string | null;
  withIcons: boolean;
  onOpen?: (key: string | null) => void;
  choice: ReactNode;
}) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  const shown = all ? shares : shares.slice(0, BARS);
  return (
    <View style={{ padding: 20, gap: 18, borderRadius: radius.large, backgroundColor: colors.surface }}>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 }}>
          <Text variant="hero" style={bigNumber(42, 56)}>
            {amountText(total, currency)}
          </Text>
          <Text variant="heading" color="inkSoft">
            {currencyName(currency)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text variant="label" color="inkFaint" style={{ flex: 1 }}>
            {`${faNumber(count)} هزینه`}
          </Text>
          {choice}
        </View>
      </View>
      <View style={{ gap: 14 }}>
        {shown.map((share) => (
          <Bar
            key={share.key ?? 'none'}
            share={share}
            name={nameOf(share.key)}
            icon={withIcons ? (iconOf(share.key) ?? 'none') : null}
            amount={moneyText(share.amount, currency)}
            alone={shares.length === 1}
            onPress={onOpen && share.key ? () => onOpen(share.key) : undefined}
          />
        ))}
        {shares.length > shown.length ? <Button kind="quiet" label={`${faNumber(shares.length - shown.length)} مورد دیگر`} onPress={() => setAll(true)} /> : null}
      </View>
    </View>
  );
}

function Bar({ share, name, icon, amount, alone, onPress }: { share: Share; name: string; icon: string | null; amount: string; alone: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  const body = (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon === null ? null : icon === 'none' ? <Icon name="tag" size={17} color={colors.inkFaint} /> : <CategoryIcon name={icon} size={18} color={colors.inkSoft} />}
        <Text variant="label" numberOfLines={1} style={{ flex: 1 }}>
          {name}
        </Text>
        <Text variant="strong" style={{ fontSize: 14 }}>
          {amount}
        </Text>
        {alone ? null : (
          <Text variant="small" color="inkFaint" style={{ minWidth: 34, textAlign: 'center' }}>
            {share.percent < 1 ? 'کمتر از ۱٪' : `${faNumber(share.percent)}٪`}
          </Text>
        )}
      </View>
      {/* A single bar has nothing to be compared with. */}
      {alone ? null : (
        <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.sunken, overflow: 'hidden' }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.max(1.5, share.percent)}%`, backgroundColor: colors.ink }} />
        </View>
      )}
    </View>
  );
  const label = `${name}، ${amount}، ${faNumber(share.percent)} درصد`;
  return onPress ? (
    <Touch onPress={onPress} accessibilityLabel={label} sink={0.99} hoverStyle={{ opacity: 0.75 }}>
      {body}
    </Touch>
  ) : (
    <View accessible accessibilityLabel={label}>
      {body}
    </View>
  );
}

function Days({ expenses, titleOf }: { expenses: readonly Expense[]; titleOf: (expense: Expense) => string }) {
  const { colors } = useTheme();
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const [limit, setLimit] = useState(DAYS);
  const days = byDay(expenses);
  return (
    <View style={{ gap: 18 }}>
      {days.slice(0, limit).map(({ day, expenses: list }) => (
        <View key={day} style={{ gap: 8 }}>
          <Text variant="strong" color="inkSoft" role="heading" style={{ fontSize: 14 }}>
            {day === today ? 'امروز' : dayWithWeekday(day, calendar, today)}
          </Text>
          <View style={{ borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden' }}>
            {list.map((expense, i) => (
              <Touch
                key={expense.id}
                onPress={() => router.push({ pathname: '/expense', params: { id: expense.id } })}
                accessibilityLabel={`${expense.note || titleOf(expense)}، ${moneyText(expense.amount, expense.currency)}`}
                sink={0.99}
                hoverStyle={{ backgroundColor: colors.sunken }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 58, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <View style={{ flex: 1, paddingVertical: 7 }}>
                  <Text variant="label" numberOfLines={1}>
                    {expense.note || titleOf(expense)}
                  </Text>
                  {expense.note ? (
                    <Text variant="small" color="inkFaint" numberOfLines={1}>
                      {titleOf(expense)}
                    </Text>
                  ) : null}
                </View>
                <Text variant="strong" style={{ fontSize: 14 }}>
                  {moneyText(expense.amount, expense.currency)}
                </Text>
              </Touch>
            ))}
          </View>
        </View>
      ))}
      {days.length > limit ? <Button kind="quiet" label="قدیمی‌ترها" onPress={() => setLimit(limit + DAYS)} /> : null}
    </View>
  );
}
