/** Everything about one task: a page on a phone, the pane beside the list on a wide screen. */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import type { Expense, Task } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useNow, useToday } from '@/lib/clock';
import { dayKey, dayText, dayWithWeekday, otherCalendar, timeText } from '@/lib/dates';
import { faDigits, faNumber } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { currencyName, amountText, moneyText, totals } from '@/lib/money';
import {
  bigNumber,
  Button,
  calmSky,
  CategoryIcon,
  closeDialog,
  Group,
  Icon,
  IconButton,
  isWeb,
  seedOf,
  SkyScene,
  skyFor,
  sunHeight,
  Text,
  toast,
  Touch,
  useInsets,
  useLayout,
  useTheme,
  useTimeLapse,
  useWidth,
  type IconName,
  type Sky,
} from '@/ui';

import { deleteTask, reopenTask, setDone } from './actions';
import { deadlineOf, isReady, paceText } from './deadline';
import { useFinish } from './FinishButton';
import { useCategoryOf, useExpensesByTask } from './hooks';

const SKY_HEIGHT = 168;
const GLASS = 'rgba(255, 255, 255, 0.18)';

export function TaskDetail({ task, pane = false }: { task: Task; pane?: boolean }) {
  const { colors, dark } = useTheme();
  const insets = useInsets();
  const inWindow = useLayout().size !== 'phone' && isWeb;
  const now = useNow();
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const [width, onLayout] = useWidth();
  const category = useCategoryOf()(task.categoryId);
  const expenses = useExpensesByTask()(task.id);

  const finished = task.completedAt !== null;
  const deadline = deadlineOf(task, now, today);
  const shown = useTimeLapse(deadline.heat, { from: Math.max(deadline.heat + 6, 8) });
  const sky = finished ? calmSky(dark) : skyFor(shown, dark);
  const top = pane ? 0 : insets.top;

  const remove = () => {
    const undo = deleteTask(task);
    const spent = expenses.length;
    toast(spent ? `«${task.title}» و ${faNumber(spent)} هزینه‌اش پاک شد` : `«${task.title}» پاک شد`, { icon: 'trash', undo });
    if (!pane) closeDialog();
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} onLayout={onLayout}>
      <View style={{ backgroundColor: sky.ground }}>
        <SkyScene
          width={width}
          height={top + SKY_HEIGHT + 50}
          horizon={(top + SKY_HEIGHT) / (top + SKY_HEIGHT + 50)}
          sky={sky}
          sun={finished ? 0.6 : shown < 0 ? null : sunHeight(shown)}
          sunRadius={30}
          sunAt={0.34}
          seed={seedOf(task.id)}
          clouds
        />
        <View style={{ height: top + SKY_HEIGHT + 34, paddingTop: top + 12, paddingHorizontal: 16, flexDirection: 'row', gap: 8 }}>
          {pane ? null : <IconButton icon={inWindow ? 'close' : 'back'} label={inWindow ? 'بستن' : 'برگشت'} onPress={closeDialog} color="#FFFFFF" background={GLASS} />}
          <View style={{ flex: 1 }} />
          <IconButton
            icon="edit"
            label="ویرایش"
            onPress={() => router.push({ pathname: '/edit', params: { id: task.id } })}
            color="#FFFFFF"
            background={GLASS}
          />
          <IconButton icon="trash" label="پاک کردن" onPress={remove} color="#FFFFFF" background={GLASS} />
        </View>
        <View style={{ paddingHorizontal: 22, paddingBottom: 24, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text variant="hero" color="#FFFFFF" maxFontSizeMultiplier={1.1} style={finished || deadline.big.length > 3 ? bigNumber(50, 66) : bigNumber(76, 84)}>
              {finished ? 'انجام شد' : deadline.big}
            </Text>
            {finished ? null : (
              <Text variant="heading" color="#FFFFFF" style={{ fontSize: 19 }}>
                {deadline.small}
              </Text>
            )}
          </View>
          <Text variant="heading" color="#FFFFFF" role="heading" style={{ fontSize: 21, lineHeight: 34 }}>
            {task.title}
          </Text>
          {category ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CategoryIcon name={category.icon} size={17} color="rgba(255, 255, 255, 0.85)" />
              <Text variant="label" color="rgba(255, 255, 255, 0.85)">
                {category.name}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: 22, paddingTop: 22, gap: 28 }}>
        <FinishPart task={task} sky={sky} />

        <Group title={task.mode === 'on' ? 'فقط همین روز' : 'مهلت'}>
          <View style={{ gap: 12 }}>
            <Line icon={task.mode === 'on' ? 'exact' : 'until'}>
              <Text variant="strong">{`${task.mode === 'on' ? '' : 'تا '}${dayWithWeekday(task.due, calendar, today)}${task.time ? `، ساعت ${timeText(task.time)}` : ''}`}</Text>
              <Text variant="label" color="inkFaint">
                {dayText(task.due, otherCalendar(calendar), true)}
              </Text>
            </Line>
          </View>
        </Group>

        <Spending task={task} expenses={expenses} />

        {task.note ? (
          <Group title="یادداشت">
            <Text selectable>{task.note}</Text>
          </Group>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Line({ icon, children }: { icon: IconName; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={colors.inkSoft} />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function FinishPart({ task, sky }: { task: Task; sky: Sky }) {
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const { closing, allowed, finish } = useFinish(task);

  if (task.completedAt !== null) {
    return (
      <View style={{ gap: 12 }}>
        <Text color="inkSoft">{`${dayWithWeekday(dayKey(task.completedAt), calendar, today)} تمامش کردی.`}</Text>
        <Button
          kind="quiet"
          icon="undo"
          label="دوباره بازش کن"
          onPress={() => {
            haptics.step();
            reopenTask(task);
          }}
        />
      </View>
    );
  }

  const when = dayWithWeekday(task.due, calendar, today);
  return (
    <View style={{ gap: 18 }}>
      {task.total !== null ? <Parts task={task} sky={sky} onFinish={finish} /> : null}
      {allowed ? (
        <Button icon="check" label={closing ? 'انجام شد' : 'انجام شد، تمامش کن'} onPress={finish} disabled={closing} />
      ) : (
        <Line icon="exact">
          <Text variant="strong">{isReady(task, today) ? 'آماده‌ای؛ فقط روزش مانده' : 'زودتر تمام نمی‌شود'}</Text>
          <Text variant="label" color="inkSoft">
            {`دکمهٔ «انجام شد» ${when} باز می‌شود.`}
          </Text>
        </Line>
      )}
    </View>
  );
}

/** Up to this many parts are shown as things to touch; more are only counted. */
const TOUCHABLE = 30;

function Parts({ task, sky, onFinish }: { task: Task; sky: Sky; onFinish: () => void }) {
  const { colors } = useTheme();
  const today = useToday();
  const { allowed } = useFinish(task);
  const [width, onLayout] = useWidth();
  const total = task.total!;
  const pace = paceText(task, today);

  const set = (done: number) => {
    if (done >= total && allowed) return onFinish();
    haptics.step();
    setDone(task, done, false);
  };

  // Rows of up to ten, so a glance counts them.
  const perRow = total <= 6 ? total : total <= 12 && width < 380 ? Math.ceil(total / 2) : 10;
  const gap = 7;
  const cell = width > 0 ? Math.min(66, Math.floor((width - gap * (perRow - 1)) / perRow)) : 0;

  return (
    <View style={{ gap: 14 }} onLayout={onLayout}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
            <Text variant="title" style={bigNumber(34, 44)}>
              {faDigits(task.done)}
            </Text>
            <Text color="inkSoft">{`از ${faDigits(total)} ${task.unit}`}</Text>
          </View>
          {pace ? (
            <Text variant="label" color="inkSoft">
              {`برای رسیدن: ${pace}`}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="minus" label={`یک ${task.unit} کمتر`} onPress={() => set(task.done - 1)} disabled={task.done === 0} background={colors.sunken} size={48} />
          <IconButton
            icon="plus"
            label={`یک ${task.unit} دیگر انجام شد`}
            onPress={() => set(task.done + 1)}
            disabled={task.done >= total}
            color={colors.onAction}
            background={colors.action}
            size={48}
          />
        </View>
      </View>
      {total <= TOUCHABLE ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {cell > 0
            ? Array.from({ length: total }, (_, i) => {
                const done = i < task.done;
                return (
                  <Touch
                    key={i}
                    // Touching the last done one takes it back.
                    onPress={() => set(i + 1 === task.done ? i : i + 1)}
                    accessibilityLabel={`${task.unit} ${faDigits(i + 1)}`}
                    accessibilityState={{ checked: done }}
                    accessibilityRole="checkbox"
                    sink={0.88}
                    hoverStyle={{ opacity: 0.75 }}
                    style={{
                      width: cell,
                      height: Math.min(cell, 42),
                      borderRadius: 11,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: done ? sky.accent : sky.track,
                    }}>
                    {done ? (
                      <Icon name="check" size={15} color={sky.card} />
                    ) : (
                      <Text variant="small" center color={colors.inkSoft} maxFontSizeMultiplier={1.1}>
                        {faDigits(i + 1)}
                      </Text>
                    )}
                  </Touch>
                );
              })
            : null}
        </View>
      ) : (
        <View style={{ height: 14, borderRadius: 7, backgroundColor: sky.track, overflow: 'hidden' }}>
          <View style={{ height: 14, borderRadius: 7, width: `${(task.done / total) * 100}%`, backgroundColor: sky.accent }} />
        </View>
      )}
    </View>
  );
}

function Spending({ task, expenses }: { task: Task; expenses: Expense[] }) {
  const { colors } = useTheme();
  const calendar = useSettings((s) => s.calendar);
  const [all, setAll] = useState(false);
  const sorted = [...expenses].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  const shown = all ? sorted : sorted.slice(0, 5);
  const sums = totals(expenses);
  return (
    <Group title="هزینه‌ها">
      {expenses.length > 0 ? (
        <View style={{ gap: 14 }}>
          <View style={{ gap: 2 }}>
            {sums.map((t) => (
              <View key={t.currency} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text variant="title" style={bigNumber(27, 38)}>
                  {amountText(t.amount, t.currency)}
                </Text>
                <Text color="inkSoft">{currencyName(t.currency)}</Text>
              </View>
            ))}
          </View>
          <View style={{ borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden' }}>
            {shown.map((expense, i) => (
              <Touch
                key={expense.id}
                onPress={() => router.push({ pathname: '/expense', params: { id: expense.id } })}
                accessibilityLabel={`${expense.note || 'هزینه'}، ${moneyText(expense.amount, expense.currency)}`}
                sink={0.99}
                hoverStyle={{ backgroundColor: colors.sunken }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: 16,
                  minHeight: 56,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: colors.line,
                }}>
                <View style={{ flex: 1, paddingVertical: 6 }}>
                  <Text variant="label" numberOfLines={1}>
                    {expense.note || 'بدون توضیح'}
                  </Text>
                  <Text variant="small" color="inkFaint">
                    {dayText(expense.day, calendar)}
                  </Text>
                </View>
                <Text variant="strong" style={{ fontSize: 14 }}>
                  {moneyText(expense.amount, expense.currency)}
                </Text>
              </Touch>
            ))}
          </View>
          {sorted.length > shown.length ? <Button kind="quiet" label={`همهٔ ${faNumber(sorted.length)} هزینه`} onPress={() => setAll(true)} /> : null}
        </View>
      ) : (
        <Text color="inkSoft">هنوز هزینه‌ای برای این کار ثبت نشده.</Text>
      )}
      <Button kind="quiet" icon="plus" label="ثبت هزینه" onPress={() => router.push({ pathname: '/expense', params: { taskId: task.id } })} />
    </Group>
  );
}
