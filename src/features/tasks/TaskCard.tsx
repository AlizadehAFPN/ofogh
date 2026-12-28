/** A task in a list. Its window shows how far the deadline is; on the day itself the sky takes the whole card. */
import { memo } from 'react';
import { View } from 'react-native';

import { useSettings } from '@/data/settings';
import type { Category, Expense, Task } from '@/data/model';
import { useNow, useToday } from '@/lib/clock';
import { dayWithWeekday, timeText } from '@/lib/dates';
import { moneyText, totals } from '@/lib/money';
import { bigNumber, calmSky, CategoryIcon, Icon, radius, seedOf, SkyScene, skyFor, sunHeight, Text, Touch, useTheme, useWidth, type Sky } from '@/ui';

import { deadlineOf, isReady, progressText, type Deadline } from './deadline';
import { FinishButton } from './FinishButton';
import { ProgressTrack } from './ProgressTrack';

const WHITE_SOFT = 'rgba(255, 255, 255, 0.82)';

interface Props {
  task: Task;
  category: Category | null;
  expenses: readonly Expense[];
  selected?: boolean;
  onOpen: (task: Task) => void;
}

export const TaskCard = memo(function TaskCard(props: Props) {
  const now = useNow();
  const today = useToday();
  const { dark, colors } = useTheme();
  const { task, selected } = props;
  const deadline = deadlineOf(task, now, today);
  const finished = task.completedAt !== null;
  const wide = !finished && (deadline.stage === 'past' || deadline.stage === 'today');
  const sky = finished ? calmSky(dark) : skyFor(deadline.heat, dark);
  return (
    <View
      style={{
        // As tall as the card beside it.
        flexGrow: 1,
        borderRadius: radius.large,
        backgroundColor: wide ? sky.ground : sky.card,
        overflow: 'hidden',
        // The card whose details stand beside the list.
        boxShadow: selected ? `0 0 0 2.5px ${colors.ink}` : undefined,
      }}>
      {wide ? <WideCard {...props} deadline={deadline} sky={sky} /> : <WindowCard {...props} deadline={deadline} sky={sky} />}
    </View>
  );
});

type Inner = Props & { deadline: Deadline; sky: Sky };

function WindowCard({ task, category, expenses, onOpen, deadline, sky }: Inner) {
  const { colors } = useTheme();
  const finished = task.completedAt !== null;
  return (
    <View style={{ flexGrow: 1, flexDirection: 'row', alignItems: 'center', paddingEnd: 12 }}>
      <Touch
        onPress={() => onOpen(task)}
        accessibilityLabel={`${task.title}، ${finished ? 'انجام شد' : deadline.text}`}
        sink={0.985}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 8 }}>
        <DayWindow deadline={deadline} sky={sky} seed={seedOf(task.id)} finished={finished} />
        <View style={{ flex: 1, gap: 4, paddingVertical: 4 }}>
          <Text variant="heading" numberOfLines={2} style={finished && { color: colors.inkSoft }}>
            {task.title}
          </Text>
          <Facts task={task} category={category} expenses={expenses} color={colors.inkSoft} />
          {task.total !== null && !finished ? <Progress task={task} fill={sky.accent} track={sky.track} color={sky.accent} /> : null}
        </View>
      </Touch>
      <FinishButton task={task} color={sky.accent} track={sky.track} surface={sky.card} />
    </View>
  );
}

function WideCard({ task, category, expenses, onOpen, deadline, sky }: Inner) {
  const [width, onLayout] = useWidth();
  const past = deadline.stage === 'past';
  const skyHeight = 74;
  return (
    <View onLayout={onLayout}>
      <SkyScene
        width={width}
        height={skyHeight + 40}
        horizon={skyHeight / (skyHeight + 40)}
        sky={sky}
        sun={past ? null : 0}
        sunAt={0.2}
        sunRadius={21}
        seed={seedOf(task.id)}
        clouds
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingEnd: 14, paddingBottom: 14 }}>
        <Touch
          onPress={() => onOpen(task)}
          accessibilityLabel={`${task.title}، ${deadline.text}`}
          sink={0.985}
          style={{ flex: 1, paddingStart: 18, paddingEnd: 10, paddingTop: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7, height: skyHeight - 2 }}>
            <Text variant="title" color="#FFFFFF" style={bigNumber(27, 40)}>
              {deadline.big}
            </Text>
            <Text variant="strong" color="#FFFFFF" style={{ fontSize: 14 }}>
              {deadline.small}
            </Text>
          </View>
          <View style={{ gap: 4, paddingTop: 10 }}>
            <Text variant="heading" color="#FFFFFF" numberOfLines={2} style={{ fontSize: 18 }}>
              {task.title}
            </Text>
            <Facts task={task} category={category} expenses={expenses} color={WHITE_SOFT} />
            {task.total !== null ? <Progress task={task} fill="#FFFFFF" track="rgba(255, 255, 255, 0.24)" color="#FFFFFF" /> : null}
          </View>
        </Touch>
        <FinishButton task={task} color="#FFFFFF" track="rgba(255, 255, 255, 0.28)" surface={sky.ground} />
      </View>
    </View>
  );
}

/** The window: the sun's height is the time left, the number says it exactly. */
export function DayWindow({ deadline, sky, seed, finished }: { deadline: Deadline; sky: Sky; seed: number; finished: boolean }) {
  const [width, height] = [84, 104];
  return (
    <View style={{ width, height, borderRadius: 19, overflow: 'hidden' }}>
      <SkyScene width={width} height={height} horizon={0.43} sky={sky} sun={finished ? 0.55 : deadline.heat < 0 ? null : sunHeight(deadline.heat)} sunRadius={10} seed={seed} />
      <View style={{ position: 'absolute', bottom: 6, start: 0, end: 0, alignItems: 'center' }}>
        {finished ? (
          <View style={{ height: 44, justifyContent: 'center' }}>
            <Icon name="check" size={24} color="#FFFFFF" />
          </View>
        ) : (
          <>
            <Text variant="title" center color="#FFFFFF" maxFontSizeMultiplier={1} style={bigNumber(30, 28)}>
              {deadline.big}
            </Text>
            <Text variant="small" center color="#FFFFFF" maxFontSizeMultiplier={1} style={{ fontSize: 10.5, lineHeight: 15 }}>
              {deadline.small}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

function Progress({ task, fill, track, color }: { task: Task; fill: string; track: string; color: string }) {
  const today = useToday();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2 }}>
      <ProgressTrack done={task.done} total={task.total!} fill={fill} track={track} style={{ flex: 1 }} />
      <Text variant="small" color={color} style={{ minWidth: 66 }}>
        {isReady(task, today) ? 'آماده‌ای' : progressText(task)}
      </Text>
    </View>
  );
}

/** The quiet line under the title: which day, which category, what it cost. */
function Facts({ task, category, expenses, color }: { task: Task; category: Category | null; expenses: readonly Expense[]; color: string }) {
  const calendar = useSettings((s) => s.calendar);
  const today = useToday();
  const spent = totals(expenses);
  const day = `${task.mode === 'on' ? 'فقط' : 'تا'} ${dayWithWeekday(task.due, calendar, today)}${task.time ? `، ${timeText(task.time)}` : ''}`;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 1 }}>
      <Fact icon={<Icon name={task.mode === 'on' ? 'exact' : 'until'} size={13} color={color} />} text={day} color={color} />
      {category ? <Fact icon={<CategoryIcon name={category.icon} size={15} color={color} />} text={category.name} color={color} /> : null}
      {spent.length > 0 ? (
        <Fact
          icon={<Icon name="wallet" size={14} color={color} />}
          text={spent.map((t) => moneyText(t.amount, t.currency)).join(' + ')}
          color={color}
        />
      ) : null}
    </View>
  );
}

const Fact = ({ icon, text, color }: { icon: React.ReactNode; text: string; color: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
    {icon}
    <Text variant="small" color={color}>
      {text}
    </Text>
  </View>
);
