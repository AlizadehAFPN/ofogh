/** A new task, or changing one. The strip of sky at the top shows how the task will stand as the date is picked. */
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { DEFAULT_UNIT, MAX_TOTAL, type Task, type TaskMode } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useData } from '@/data/store';
import { DatePicker } from '@/features/calendar/DatePicker';
import { useNow, useToday } from '@/lib/clock';
import { addDays, dayWithWeekday, type DayKey } from '@/lib/dates';
import { faDigits, latinDigits } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import {
  bigNumber,
  Button,
  CategoryIcon,
  Chip,
  closeDialog,
  Dialog,
  Field,
  Group,
  Icon,
  IconButton,
  isWeb,
  SkyScene,
  skyFor,
  sunHeight,
  Switch,
  Text,
  Touch,
  useLayout,
  useTheme,
  useTimeLapse,
  useWidth,
  type FieldRef,
} from '@/ui';

import { createTask, updateTask, type TaskDraft } from './actions';
import { deadlineOf } from './deadline';
import { useSelection } from '@/features/shell/selection';

const QUICK_DAYS = [
  [0, 'امروز'],
  [1, 'فردا'],
  [3, '۳ روز'],
  [7, '۷ روز'],
  [30, '۳۰ روز'],
] as const;
const QUICK_TIMES = ['09:00', '12:00', '18:00'];

/** "1830", "۱۸:۳۰", "9" → "18:30", "18:30", "09:00"; null when it is not a time. */
export function readTime(text: string): string | null {
  const digits = latinDigits(text).replace(/[^\d:]/g, '');
  const [h, m = ''] = digits.includes(':') ? digits.split(':') : digits.length > 2 ? [digits.slice(0, -2), digits.slice(-2)] : [digits];
  if (!h || Number(h) > 23 || Number(m || 0) > 59) return null;
  return `${h.padStart(2, '0')}:${m.padEnd(2, '0')}`;
}

export function TaskEditor({ task, due, categoryId }: { task?: Task; due?: DayKey; categoryId?: string }) {
  const { colors } = useTheme();
  const { height } = useLayout();
  const today = useToday();
  const categories = useData((s) => s.categories);
  const title = useRef<FieldRef>(null);

  const [draft, setDraft] = useState<TaskDraft>(() =>
    task
      ? { title: task.title, note: task.note, categoryId: task.categoryId, due: task.due, time: task.time, mode: task.mode, total: task.total, unit: task.unit }
      : { title: '', note: '', categoryId: categoryId ?? null, due: due ?? addDays(today, 1), time: null, mode: 'by', total: null, unit: DEFAULT_UNIT },
  );
  const [timeInput, setTimeInput] = useState(draft.time ? faDigits(draft.time) : '');
  const [timed, setTimed] = useState(draft.time !== null);
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<TaskDraft>) => {
    setTouched(true);
    setDraft((d) => ({ ...d, ...patch }));
  };

  // A category made from here is the one this task was waiting for.
  const [awaiting, setAwaiting] = useState<string[] | null>(null);
  const made = awaiting ? categories.find((c) => !awaiting.includes(c.id)) : undefined;
  if (made) {
    setAwaiting(null);
    set({ categoryId: made.id });
  }

  const time = timed ? readTime(timeInput) : null;
  // Left empty it only means that no time was set after all.
  const timeWrong = timed && timeInput !== '' && time === null;
  const ready = draft.title.trim() !== '' && !timeWrong;

  const save = () => {
    if (!ready) return title.current?.focus();
    const clean: TaskDraft = { ...draft, title: draft.title.trim(), note: draft.note.trim(), unit: draft.unit.trim() || DEFAULT_UNIT, time };
    haptics.success();
    if (task) updateTask(task, clean);
    else useSelection.setState({ taskId: createTask(clean) });
    closeDialog();
  };

  return (
    <Dialog
      title={task ? 'ویرایش کار' : 'کار تازه'}
      dirty={touched && (draft.title.trim() !== '' || draft.note.trim() !== '')}
      // A phone on its side has no room for both the sky and the form.
      header={height < 480 ? undefined : <Preview draft={{ ...draft, time }} />}
      footer={<Button label={task ? 'ذخیره' : 'بگذارش روی افق'} onPress={save} disabled={!ready} />}>
      <Field
        ref={title}
        label="عنوان کار"
        placeholder="چه کاری باید انجام شود؟"
        value={draft.title}
        onChangeText={(text) => set({ title: text })}
        autoFocus={!task}
        maxLength={200}
        returnKeyType="done"
        onSubmitEditing={isWeb ? save : undefined}
        style={{ fontSize: 18, minHeight: 58, backgroundColor: colors.surface }}
      />

      <Group title="کِی باید انجام شود؟">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <ModeCard mode="by" selected={draft.mode === 'by'} onPress={() => set({ mode: 'by' })} />
          <ModeCard mode="on" selected={draft.mode === 'on'} onPress={() => set({ mode: 'on' })} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {QUICK_DAYS.map(([days, label]) => (
            <Chip key={days} label={label} selected={draft.due === addDays(today, days)} onPress={() => set({ due: addDays(today, days) })} />
          ))}
        </View>
        <DatePicker value={draft.due} onChange={(day) => set({ due: day })} />
        <Row label="ساعت مشخصی دارد" control={<Switch label="ساعت مشخصی دارد" value={timed} onChange={setTimed} />} />
        {timed ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Field
                label="ساعت"
                placeholder="۱۸:۳۰"
                value={timeInput}
                onChangeText={(text) => {
                  setTouched(true);
                  setTimeInput(faDigits(latinDigits(text).replace(/[^\d:]/g, '').slice(0, 5)));
                }}
                onBlur={() => time && setTimeInput(faDigits(time))}
                // Android has no such keyboard; without the colon "1830" is understood too.
                keyboardType={Platform.OS === 'android' ? 'number-pad' : 'numbers-and-punctuation'}
                maxLength={5}
                style={{ width: 96, textAlign: 'center', backgroundColor: colors.surface }}
              />
              {QUICK_TIMES.map((t) => (
                <Chip key={t} label={faDigits(t)} selected={time === t} onPress={() => setTimeInput(faDigits(t))} />
              ))}
            </View>
            {timeWrong ? (
              <Text variant="label" color="danger">
                ساعت را مثل ۱۸:۳۰ بنویس.
              </Text>
            ) : null}
          </View>
        ) : null}
      </Group>

      <Group title="چند بخش دارد؟">
        <Row
          label="از چند مورد تشکیل شده"
          hint="مثلاً ۱۰ قسط یا ۱۲ فصل که یکی‌یکی تمام می‌شوند."
          control={<Switch label="از چند مورد تشکیل شده" value={draft.total !== null} onChange={(on) => set({ total: on ? 10 : null })} />}
        />
        {draft.total !== null ? <Count total={draft.total} unit={draft.unit} onTotal={(total) => set({ total })} onUnit={(unit) => set({ unit })} /> : null}
      </Group>

      <Group title="دسته">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {categories.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              icon={(color) => <CategoryIcon name={c.icon} size={17} color={color} />}
              selected={draft.categoryId === c.id}
              onPress={() => set({ categoryId: draft.categoryId === c.id ? null : c.id })}
            />
          ))}
          <Chip
            label="دستهٔ تازه"
            icon={(color) => <Icon name="plus" size={13} color={color} />}
            selected={false}
            onPress={() => {
              setAwaiting(categories.map((c) => c.id));
              router.push('/category');
            }}
          />
        </View>
      </Group>

      <Group title="یادداشت">
        <Field
          label="یادداشت"
          placeholder="هر چیزی که باید یادت بماند"
          value={draft.note}
          onChangeText={(note) => set({ note })}
          multiline
          maxLength={4000}
          style={{ minHeight: 96, textAlignVertical: 'top', backgroundColor: colors.surface }}
        />
      </Group>
    </Dialog>
  );
}

function Preview({ draft }: { draft: TaskDraft }) {
  const now = useNow();
  const today = useToday();
  const { dark } = useTheme();
  const calendar = useSettings((s) => s.calendar);
  const [width, onLayout] = useWidth();
  const deadline = deadlineOf(draft, now, today);
  const shown = useTimeLapse(deadline.heat);
  const sky = skyFor(shown, dark);
  const [height, horizon] = [128, 0.56];
  return (
    <View onLayout={onLayout} style={{ height, marginHorizontal: 22, marginBottom: 10, borderRadius: 24, overflow: 'hidden', backgroundColor: sky.ground }}>
      <SkyScene width={width} height={height} horizon={horizon} sky={sky} sun={shown < 0 ? null : sunHeight(shown)} sunRadius={17} sunAt={0.16 + 0.3 * sunHeight(shown)} seed={3} clouds />
      <View style={{ position: 'absolute', bottom: 8, start: 18, end: 18, flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
        <Text variant="title" color="#FFFFFF" maxFontSizeMultiplier={1.1} style={bigNumber(31, 42)}>
          {deadline.big}
        </Text>
        <Text variant="strong" color="#FFFFFF" maxFontSizeMultiplier={1.1} style={{ flex: 1, fontSize: 14 }}>
          {deadline.small}
        </Text>
        <Text variant="label" color="rgba(255, 255, 255, 0.88)" maxFontSizeMultiplier={1.1}>
          {`${draft.mode === 'on' ? 'فقط' : 'تا'} ${dayWithWeekday(draft.due, calendar, today)}`}
        </Text>
      </View>
    </View>
  );
}

const MODES: Record<TaskMode, { title: string; text: string }> = {
  by: { title: 'تا این روز', text: 'زودتر هم می‌شود، مثل کار بانکی' },
  on: { title: 'فقط همین روز', text: 'زودتر نمی‌شود، مثل امتحان' },
};

function ModeCard({ mode, selected, onPress }: { mode: TaskMode; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const { title, text } = MODES[mode];
  return (
    <Touch
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{ flex: 1, padding: 14, gap: 8, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 2, borderColor: selected ? colors.ink : 'transparent' }}>
      <ModePicture mode={mode} color={selected ? colors.ink : colors.inkFaint} track={colors.line} />
      <View>
        <Text variant="strong">{title}</Text>
        <Text variant="small" color="inkSoft">
          {text}
        </Text>
      </View>
    </Touch>
  );
}

/** Days in a row, the ones the task may be done on filled in: all of them, or only the last. */
function ModePicture({ mode, color, track }: { mode: TaskMode; color: string; track: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} importantForAccessibility="no-hide-descendants" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ flex: 1, height: 14, borderRadius: 5, backgroundColor: mode === 'by' || i === 4 ? color : track }} />
      ))}
    </View>
  );
}

function Row({ label, hint, control }: { label: string; hint?: string; control: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: colors.surface }}>
      <View style={{ flex: 1 }}>
        <Text variant="label" style={{ fontSize: 14.5 }}>
          {label}
        </Text>
        {hint ? (
          <Text variant="small" color="inkFaint">
            {hint}
          </Text>
        ) : null}
      </View>
      {control}
    </View>
  );
}

function Count({ total, unit, onTotal, onUnit }: { total: number; unit: string; onTotal: (total: number) => void; onUnit: (unit: string) => void }) {
  const { colors } = useTheme();
  // What is being typed may be empty for a moment; the task keeps the last real number.
  const [typed, setTyped] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(MAX_TOTAL, Math.max(1, n));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconButton icon="minus" label="یکی کمتر" onPress={() => onTotal(clamp(total - 1))} disabled={total <= 1} background={colors.surface} size={48} />
      <Field
        label="تعداد"
        value={typed ?? faDigits(total)}
        onChangeText={(text) => {
          const digits = latinDigits(text).replace(/\D/g, '').slice(0, 3);
          setTyped(faDigits(digits));
          if (Number(digits) >= 1) onTotal(clamp(Number(digits)));
        }}
        onBlur={() => setTyped(null)}
        keyboardType="number-pad"
        selectTextOnFocus
        style={{ width: 74, textAlign: 'center', fontSize: 19, backgroundColor: colors.surface }}
      />
      <IconButton icon="plus" label="یکی بیشتر" onPress={() => onTotal(clamp(total + 1))} disabled={total >= MAX_TOTAL} background={colors.surface} size={48} />
      <Field
        label="نام هر مورد"
        placeholder="مورد، فصل، قسط…"
        value={unit}
        onChangeText={onUnit}
        selectTextOnFocus
        maxLength={20}
        style={{ flex: 1, minWidth: 0, backgroundColor: colors.surface }}
      />
    </View>
  );
}
