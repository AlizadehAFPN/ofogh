/**
 * The round button at the end of a card. It finishes a task, or adds one more part of a counted
 * one. For a task that belongs to its day it stays a pin until that day comes.
 */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { Task } from '@/data/model';
import { useSettings } from '@/data/settings';
import { useToday } from '@/lib/clock';
import { dayWithWeekday } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { Icon, toast, Touch, type IconName } from '@/ui';

import { completeTask, reopenTask, setDone } from './actions';
import { canFinish, isReady } from './deadline';

/** The tick is seen filling before the card leaves the list. */
const MOMENT = 380;

export function useFinish(task: Task) {
  const today = useToday();
  const calendar = useSettings((s) => s.calendar);
  const [closing, setClosing] = useState(false);
  const busy = useRef(false);
  const allowed = canFinish(task, today);

  const refuse = () => {
    haptics.refuse();
    toast(`این کار فقط سرِ روزش تمام می‌شود: ${dayWithWeekday(task.due, calendar, today)}`, { icon: 'exact' });
  };

  const finish = () => {
    if (busy.current) return;
    if (!allowed) return refuse();
    busy.current = true;
    setClosing(true);
    haptics.success();
    const before = task.done;
    setTimeout(() => {
      completeTask(task);
      busy.current = false;
      setClosing(false);
      toast(`«${task.title}» انجام شد`, { icon: 'check', undo: () => reopenTask(task, before) });
    }, MOMENT);
  };

  /** One more part; the last one finishes the task when its day allows it. */
  const step = () => {
    if (busy.current || task.total === null) return;
    if (task.done + 1 >= task.total && allowed) return finish();
    if (task.done >= task.total) return refuse();
    haptics.step();
    setDone(task, task.done + 1, false);
  };

  return { closing, allowed, ready: isReady(task, today), finish, step, refuse };
}

export function FinishButton({ task, color, track, surface }: { task: Task; color: string; track: string; surface: string }) {
  const { closing, allowed, ready, finish, step, refuse } = useFinish(task);
  const pop = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const finished = task.completedAt !== null;
  const counted = task.total !== null && !finished;
  const full = closing || finished;

  const press = () => {
    pop.set(withSequence(withTiming(1.14, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 })));
    if (finished) {
      haptics.step();
      reopenTask(task);
      toast(`«${task.title}» دوباره باز شد`, { icon: 'undo' });
    } else if (counted) step();
    else finish();
  };

  const icon: IconName = full ? 'check' : counted ? (ready ? 'check' : 'plus') : allowed ? 'check' : 'exact';
  const label = finished
    ? `باز کردن دوبارهٔ ${task.title}`
    : counted && !ready
      ? `یک ${task.unit} دیگر از ${task.title} انجام شد`
      : allowed
        ? `${task.title} انجام شد`
        : `${task.title}: فقط سرِ روزش تمام می‌شود`;
  const [size, line] = [46, 3];
  const r = (size - line) / 2;
  const length = 2 * Math.PI * r;
  const ratio = full ? 1 : counted ? task.done / task.total! : 0;

  return (
    <Animated.View style={animated}>
      <Touch onPress={!allowed && !counted ? refuse : press} accessibilityLabel={label} sink={0.9} hitSlop={6} hoverStyle={{ opacity: 0.8 }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={line} fill={full ? color : 'none'} />
            {ratio > 0 ? (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={color}
                strokeWidth={line}
                strokeLinecap="round"
                strokeDasharray={`${length * ratio} ${length}`}
                fill="none"
                // Starts at the top and runs the way Persian reads.
                transform={`translate(${size} 0) scale(-1 1) rotate(-90 ${size / 2} ${size / 2})`}
              />
            ) : null}
          </Svg>
          <Icon name={icon} size={icon === 'exact' ? 17 : 19} color={full ? surface : color} />
        </View>
      </Touch>
    </Animated.View>
  );
}
