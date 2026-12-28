import { useState } from 'react';
import { Platform, View } from 'react-native';

import type { Expense, Task } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useData } from '@/data/store';
import { DatePicker } from '@/features/calendar/DatePicker';
import { addExpense, deleteExpense, updateExpense } from '@/features/tasks/actions';
import { finishedTasks, soonestFirst } from '@/features/tasks/sections';
import { useToday } from '@/lib/clock';
import { addDays, dayWithWeekday } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { amountInput, amountInWords, amountText, CURRENCIES, currencyName, moneyText, parseAmount } from '@/lib/money';
import { Button, Chip, closeDialog, Dialog, Field, fonts, Group, Segmented, Text, toast, Touch, Icon, useTheme } from '@/ui';

export function ExpenseEditor({ expense, taskId }: { expense?: Expense; taskId?: string }) {
  const { colors } = useTheme();
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const lastCurrency = useSettings((s) => s.currency);
  const setSettings = useSettings((s) => s.set);

  const [currency, setCurrency] = useState(expense?.currency ?? lastCurrency);
  const [text, setText] = useState(expense ? amountInput(amountText(expense.amount, expense.currency), expense.currency) : '');
  const [note, setNote] = useState(expense?.note ?? '');
  const [day, setDay] = useState(expense?.day ?? today);
  const [picking, setPicking] = useState(expense !== undefined && expense.day !== today && expense.day !== addDays(today, -1));
  const [chosen, setChosen] = useState(expense?.taskId ?? taskId ?? null);

  const amount = parseAmount(text, currency);
  const ready = amount !== null && chosen !== null;

  const save = () => {
    if (amount === null || chosen === null) return;
    const draft = { taskId: chosen, amount, currency, note: note.trim(), day };
    if (expense) updateExpense(expense.id, draft);
    else addExpense(draft);
    setSettings({ currency });
    haptics.success();
    closeDialog();
  };

  return (
    <Dialog
      title={expense ? 'ویرایش هزینه' : 'ثبت هزینه'}
      dirty={text !== '' && !expense}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {expense ? (
            <Button
              kind="danger"
              icon="trash"
              label="پاک کردن"
              onPress={() => {
                toast(`${moneyText(expense.amount, expense.currency)} پاک شد`, { icon: 'trash', undo: deleteExpense(expense) });
                closeDialog();
              }}
            />
          ) : null}
          <Button label="ذخیره" onPress={save} disabled={!ready} style={{ flex: 1 }} />
        </View>
      }>
      <View style={{ gap: 10 }}>
        <Field
          label={`مبلغ به ${currencyName(currency)}`}
          placeholder="۰"
          value={text}
          onChangeText={(t) => setText(amountInput(t, currency))}
          keyboardType="decimal-pad"
          autoFocus={!expense}
          style={{ fontFamily: fonts.display, fontSize: 40, minHeight: 84, paddingTop: Platform.OS === 'ios' ? 14 : 6, paddingBottom: Platform.OS === 'ios' ? 2 : 6, textAlign: 'center', backgroundColor: colors.surface }}
        />
        <Text variant="label" center color="inkSoft" style={{ minHeight: 22 }}>
          {amount === null ? '' : amountInWords(amount, currency)}
        </Text>
        <Segmented
          label="ارز"
          options={CURRENCIES.map((c) => ({ value: c, label: currencyName(c) }))}
          value={currency}
          onChange={(c) => {
            setCurrency(c);
            setText(amountInput(text, c));
          }}
        />
      </View>

      <Group title="بابتِ">
        <Field label="بابتِ" placeholder="مثلاً هزینهٔ پست (اختیاری)" value={note} onChangeText={setNote} maxLength={200} returnKeyType="done" style={{ backgroundColor: colors.surface }} />
      </Group>

      <Group title="کِی">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="امروز" selected={day === today} onPress={() => (setDay(today), setPicking(false))} />
          <Chip label="دیروز" selected={day === addDays(today, -1)} onPress={() => (setDay(addDays(today, -1)), setPicking(false))} />
          <Chip
            label={day === today || day === addDays(today, -1) ? 'روز دیگر' : dayWithWeekday(day, calendar, today)}
            selected={day !== today && day !== addDays(today, -1)}
            onPress={() => setPicking(!picking)}
          />
        </View>
        {picking ? <DatePicker value={day} onChange={setDay} colored={false} latest={today} /> : null}
      </Group>

      {taskId || expense ? null : <TaskChoice chosen={chosen} onChoose={setChosen} />}
    </Dialog>
  );
}

const CHOICES = 6;

/** When the expense is not started from a task's own page: which task it was for. */
function TaskChoice({ chosen, onChoose }: { chosen: string | null; onChoose: (id: string) => void }) {
  const { colors } = useTheme();
  const tasks = useData((s) => s.tasks);
  const [all, setAll] = useState(false);
  const ordered: Task[] = [...tasks.filter((t) => t.completedAt === null).sort(soonestFirst), ...finishedTasks(tasks)];
  const shown = all ? ordered : ordered.slice(0, CHOICES);
  return (
    <Group title="برای کدام کار؟">
      <View style={{ borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden' }}>
        {shown.map((task, i) => (
          <Touch
            key={task.id}
            onPress={() => {
              haptics.tap();
              onChoose(task.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen === task.id }}
            sink={0.99}
            hoverStyle={{ backgroundColor: colors.sunken }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <Text variant={chosen === task.id ? 'strong' : 'label'} numberOfLines={1} style={{ flex: 1 }}>
              {task.title}
            </Text>
            {chosen === task.id ? <Icon name="check" size={18} color={colors.ink} /> : null}
          </Touch>
        ))}
      </View>
      {ordered.length > shown.length ? <Button kind="quiet" label="همهٔ کارها" onPress={() => setAll(true)} /> : null}
    </Group>
  );
}
