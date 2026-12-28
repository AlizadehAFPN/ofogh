/**
 * The top of the first page: every open task as a sun on its way down to today. The sky is the
 * sky of the nearest deadline, so one look says what kind of day it is.
 */
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Task } from '@/data/model';
import { useSettings } from '@/data/settings';
import { deadlineOf } from '@/features/tasks/deadline';
import { soonestFirst } from '@/features/tasks/sections';
import { useNow, useToday } from '@/lib/clock';
import { dayText, otherCalendar, weekdayName } from '@/lib/dates';
import { faNumber } from '@/lib/format';
import { skyFor, SkyScene, Text, Touch, useTheme, useTimeLapse, type Sky } from '@/ui';
import { mix } from '@/ui/color';

import { ARC_TICKS, arcPath, arcPoint, orbsOf, type ArcBox, type Orb } from './arc';

const SUN = 23;
const ORB = 19;
/** With nothing waiting the sky is as clear as two months away. */
const CLEAR = 60;

/** The day's sky as a backdrop for white text: a little deeper than on a card, deeper still at night. */
function backdrop(days: number, dark: boolean): Sky {
  const sky = skyFor(days, dark);
  const night = (color: string, amount: number) => (dark ? mix(color, '#060B18', amount) : color);
  return {
    ...sky,
    top: night(sky.top, 0.42),
    mid: night(mix(sky.mid, sky.top, 0.38), 0.34),
    low: night(sky.low, 0.22),
    ridge: night(mix(sky.mid, sky.top, 0.7), 0.4),
  };
}

export function Horizon({
  tasks,
  width,
  height,
  top,
  actions,
  onOpen,
}: {
  /** Open tasks only. */
  tasks: readonly Task[];
  width: number;
  height: number;
  /** Space the status bar takes. */
  top: number;
  actions: ReactNode;
  onOpen: (task: Task) => void;
}) {
  const now = useNow();
  const today = useToday();
  const { dark, colors } = useTheme();
  const calendar = useSettings((s) => s.calendar);
  const [shownOrb, setShownOrb] = useState<string | null>(null);

  const timed = tasks.map((task) => ({ task, ...deadlineOf(task, now, today) }));
  const nearest = [...timed].sort((a, b) => soonestFirst(a.task, b.task)).find((t) => t.stage !== 'past') ?? timed[0];
  const heat = nearest ? nearest.heat : CLEAR;
  // On opening, the day passes in a moment: the sun comes down to where it stands today.
  const shown = useTimeLapse(heat, { from: CLEAR, duration: 1500 });

  const base = height - 78;
  const box: ArcBox = { width, base, rise: base - top - 96 };
  const orbs = orbsOf(timed, box);
  const sunOrb = nearest && nearest.stage !== 'past' ? orbs.find((o) => o.tasks.includes(nearest.task)) : undefined;
  const active = orbs.find((o) => o.tasks[0].id === shownOrb);
  const sky = backdrop(shown, dark);
  const count = (stage: 'past' | 'today') => timed.filter((t) => t.stage === stage).length;

  return (
    <View style={{ height, width: '100%', overflow: 'hidden' }}>
      <SkyScene
        width={width}
        height={height}
        horizon={base / height}
        sky={sky}
        sun={shown < 0 ? null : 0}
        sunPoint={arcPoint(Math.max(0, shown), box)}
        sunRadius={SUN}
        ground={colors.background}
        seed={2.1}
        clouds
      />
      <Svg width={width} height={height} style={{ position: 'absolute' }} pointerEvents="none">
        <Path d={arcPath(box)} stroke="#FFFFFF" strokeOpacity={0.42} strokeWidth={1.6} strokeDasharray="0.1 7" strokeLinecap="round" fill="none" />
      </Svg>

      {/* Closes an open label when anything else in the sky is touched. */}
      {active ? <Pressable tabIndex={-1} onPress={() => setShownOrb(null)} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} /> : null}

      <View pointerEvents="box-none" style={{ paddingTop: top + 10, paddingHorizontal: 20 }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View pointerEvents="none" style={{ flex: 1 }}>
            <Text variant="strong" color="#FFFFFF">
              {`${weekdayName(today)} ${dayText(today, calendar)}`}
            </Text>
            <Text variant="small" color="rgba(255, 255, 255, 0.85)">
              {dayText(today, otherCalendar(calendar), true)}
            </Text>
          </View>
          {actions}
        </View>
        <View pointerEvents="none" style={{ paddingTop: 10, maxWidth: 420 }}>
          <Text variant="hero" color="#FFFFFF" role="heading">
            {headline(count('past'), count('today'), nearest?.text)}
          </Text>
          {nearest && nearest.stage !== 'past' ? (
            <Text variant="label" color="rgba(255, 255, 255, 0.92)" numberOfLines={1} style={{ maxWidth: '78%' }}>
              {`نزدیک‌ترین: ${nearest.task.title}`}
            </Text>
          ) : null}
        </View>
      </View>

      {orbs.map((orb, i) => (
        <OrbButton
          key={orb.tasks[0].id}
          orb={orb}
          width={width}
          index={i}
          sun={orb === sunOrb}
          onPress={() => (orb.tasks.length === 1 && shownOrb === orb.tasks[0].id ? onOpen(orb.tasks[0]) : setShownOrb(orb.tasks[0].id))}
          onHover={() => setShownOrb(orb.tasks[0].id)}
        />
      ))}

      {ARC_TICKS.filter((t) => t.days !== 14 || width > 420).map(({ days, label }) => (
        <View key={days} pointerEvents="none" style={{ position: 'absolute', start: width - arcPoint(days, box).x - 40, width: 80, bottom: 8, alignItems: 'center' }}>
          <Text variant="small" center color="inkFaint" maxFontSizeMultiplier={1.1} style={{ fontSize: 11.5 }}>
            {label}
          </Text>
        </View>
      ))}

      {active ? <OrbLabel orb={active} width={width} onOpen={onOpen} onLeave={() => setShownOrb(null)} /> : null}
    </View>
  );
}

function headline(past: number, today: number, nearest: string | undefined): string {
  if (today > 0) return today === 1 ? 'امروز یک کار داری' : `امروز ${faNumber(today)} کار داری`;
  if (nearest === undefined) return 'افق صاف است';
  if (past > 0) return past === 1 ? 'یک کار از مهلتش گذشته' : `${faNumber(past)} کار از مهلتش گذشته`;
  return `${nearest} تا مهلت بعدی`;
}

function OrbButton({ orb, width, index, sun, onPress, onHover }: { orb: Orb; width: number; index: number; sun: boolean; onPress: () => void; onHover: () => void }) {
  const { dark } = useTheme();
  const sky = skyFor(orb.days, dark);
  const many = orb.tasks.length > 1;
  const size = sun ? SUN * 2 : many ? ORB + 5 : ORB;
  const hit = 44;
  // On its last day the sun is half behind the hills: the number goes in the half that shows.
  const low = sun && orb.days < 0.5;
  const label = many ? `${faNumber(orb.tasks.length)} کار` : orb.tasks[0].title;
  return (
    <Animated.View
      entering={sun ? FadeIn.delay(1300) : ZoomIn.delay(250 + index * 70).duration(360)}
      style={{ position: 'absolute', start: width - orb.x - hit / 2, top: orb.y - hit / 2, width: hit, height: hit }}>
      <Touch
        onPress={onPress}
        onHoverIn={onHover}
        accessibilityLabel={label}
        sink={0.88}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            // The nearest one is the sun of the picture itself; here is only its number.
            ...(sun
              ? null
              : { backgroundColor: skyFor(orb.days, false).accent, borderWidth: 2, borderColor: '#FFFFFF', boxShadow: '0 0 14px rgba(255, 255, 255, 0.45)' }),
          }}>
          {many ? (
            <Text variant="strong" center color={sun ? sky.top : '#FFFFFF'} maxFontSizeMultiplier={1} style={{ fontSize: sun ? 18 : 12, lineHeight: sun ? 26 : 18, transform: [{ translateY: low ? -11 : 0 }] }}>
              {faNumber(orb.tasks.length)}
            </Text>
          ) : null}
        </View>
      </Touch>
    </Animated.View>
  );
}

const LABEL_WIDTH = 224;
const LABEL_ROWS = 4;

/** What a sun stands for: its tasks, each a way to its page. */
function OrbLabel({ orb, width, onOpen, onLeave }: { orb: Orb; width: number; onOpen: (task: Task) => void; onLeave: () => void }) {
  const now = useNow();
  const today = useToday();
  const { colors } = useTheme();
  const shown = orb.tasks.slice(0, LABEL_ROWS);
  const rowHeight = 46;
  const height = shown.length * rowHeight + 12;
  const left = Math.min(width - LABEL_WIDTH - 12, Math.max(12, orb.x - LABEL_WIDTH / 2));
  // Below the sun when it stands too high for the label to fit above it.
  const above = orb.y - 26 - height;
  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      onPointerLeave={(e) => (e.nativeEvent.pointerType === 'mouse' ? onLeave() : undefined)}
      style={{
        position: 'absolute',
        start: width - left - LABEL_WIDTH,
        top: above > 60 ? above : orb.y + 22,
        width: LABEL_WIDTH,
        padding: 6,
        borderRadius: 18,
        backgroundColor: colors.surface,
        boxShadow: '0 12px 32px rgba(5, 12, 28, 0.3)',
      }}>
      {shown.map((task) => (
        <Touch
          key={task.id}
          onPress={() => onOpen(task)}
          hoverStyle={{ backgroundColor: colors.sunken }}
          style={{ height: rowHeight, borderRadius: 13, paddingHorizontal: 10, justifyContent: 'center' }}>
          <Text variant="strong" numberOfLines={1} style={{ fontSize: 13.5, lineHeight: 21 }}>
            {task.title}
          </Text>
          <Text variant="small" color="inkFaint" style={{ fontSize: 11.5, lineHeight: 17 }}>
            {deadlineOf(task, now, today).text}
            {task === shown[shown.length - 1] && orb.tasks.length > LABEL_ROWS ? `، و ${faNumber(orb.tasks.length - LABEL_ROWS)} کار دیگر` : ''}
          </Text>
        </Touch>
      ))}
    </Animated.View>
  );
}
