/** The categories, each with its own stretch of horizon: its tasks as suns, its nearest deadline as the sky. */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { Category, Task } from '@/data/model';
import { useData } from '@/data/store';
import { orbsOf } from '@/features/horizon/arc';
import { Empty, Page } from '@/features/shell/Page';
import { useSelection } from '@/features/shell/selection';
import { createCategory, moveCategory } from '@/features/tasks/actions';
import { deadlineOf } from '@/features/tasks/deadline';
import { soonestFirst } from '@/features/tasks/sections';
import { useNow, useToday } from '@/lib/clock';
import { faNumber } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { moneyText, totals } from '@/lib/money';
import { Button, calmSky, CategoryIcon, Chip, Icon, IconButton, radius, seedOf, SkyScene, skyFor, Text, Touch, useTheme, useWidth, type CategoryIconName } from '@/ui';

const newCategory = () => router.push('/category');

/** Only offered while there is no category yet; none is made without being asked for. */
const SUGGESTIONS: readonly (readonly [string, CategoryIconName])[] = [
  ['کارهای شخصی', 'user'],
  ['پیگیری‌های بانکی', 'bank'],
  ['درس و امتحان', 'graduation-cap'],
  ['خانه', 'house'],
  ['کار', 'briefcase'],
  ['سلامت', 'heartbeat'],
];

export function CategoriesScreen() {
  const { colors } = useTheme();
  const tasks = useData((s) => s.tasks);
  const categories = useData((s) => s.categories);
  const [ordering, setOrdering] = useState(false);
  const [width, onLayout] = useWidth();
  const columns = width >= 660 ? 2 : 1;
  const known = new Set(categories.map((c) => c.id));
  const loose = tasks.filter((t) => t.completedAt === null && !(t.categoryId && known.has(t.categoryId)));

  if (categories.length === 0) {
    return (
      <Page title="دسته‌ها">
        <Empty title="دسته‌ها را خودت می‌سازی" text="با یک نام و یک نشان. بعد کارها را با آن‌ها جدا می‌کنی و می‌بینی هر دسته چقدر خرج داشته.">
          <Button icon="plus" label="دستهٔ تازه" onPress={newCategory} />
          <Text variant="label" center color="inkFaint" style={{ paddingTop: 26, paddingBottom: 10 }}>
            یا یکی از این‌ها را با یک لمس بساز
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {SUGGESTIONS.map(([name, icon]) => (
              <Chip key={name} label={name} icon={(color) => <CategoryIcon name={icon} size={17} color={color} />} selected={false} onPress={() => createCategory(name, icon)} />
            ))}
          </View>
        </Empty>
      </Page>
    );
  }

  const show = (filter: string) => {
    useSelection.setState({ filter });
    router.navigate('/');
  };
  const cell = { width: columns === 2 ? '50%' : '100%', padding: 6 } as const;

  return (
    <Page
      title="دسته‌ها"
      actions={
        <>
          {categories.length > 1 ? (
            <Button kind="quiet" label={ordering ? 'تمام' : 'ترتیب'} onPress={() => setOrdering(!ordering)} style={{ minHeight: 44, paddingHorizontal: 16 }} />
          ) : null}
          <Button icon="plus" label="دستهٔ تازه" onPress={newCategory} style={{ minHeight: 44, paddingHorizontal: 16 }} />
        </>
      }>
      <View onLayout={onLayout}>
        <View key={columns} style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -6 }}>
        {(width > 0 ? categories : []).map((category, i) => (
          <Animated.View key={category.id} layout={LinearTransition.duration(240)} style={cell}>
            <CategoryCard
              category={category}
              tasks={tasks.filter((t) => t.categoryId === category.id)}
              onOpen={() => show(category.id)}
              endWidth={ordering ? 92 : 44}
              end={
                ordering ? (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <IconButton icon="up" label={`${category.name} بالاتر`} disabled={i === 0} onPress={() => (haptics.step(), moveCategory(category, -1))} size={40} background={colors.sunken} />
                    <IconButton icon="down" label={`${category.name} پایین‌تر`} disabled={i === categories.length - 1} onPress={() => (haptics.step(), moveCategory(category, 1))} size={40} background={colors.sunken} />
                  </View>
                ) : (
                  <IconButton icon="edit" label={`ویرایش ${category.name}`} onPress={() => router.push({ pathname: '/category', params: { id: category.id } })} size={42} color={colors.inkSoft} />
                )
              }
            />
          </Animated.View>
        ))}
        {width > 0 && loose.length > 0 ? (
          <View style={cell}>
            <CategoryCard category={null} tasks={loose} onOpen={() => show('none')} />
          </View>
        ) : null}
        </View>
      </View>
    </Page>
  );
}

const STRIP = 84;

function CategoryCard({
  category,
  tasks,
  onOpen,
  end,
  endWidth = 0,
}: {
  category: Category | null;
  tasks: Task[];
  onOpen: () => void;
  end?: ReactNode;
  /** Room the buttons at the end take. */
  endWidth?: number;
}) {
  const { colors, dark } = useTheme();
  const now = useNow();
  const today = useToday();
  const expenses = useData((s) => s.expenses);
  const [width, onLayout] = useWidth();

  const open = tasks.filter((t) => t.completedAt === null).sort(soonestFirst);
  const timed = open.map((task) => ({ task, heat: deadlineOf(task, now, today).heat }));
  const nearest = open[0] ? deadlineOf(open[0], now, today) : null;
  const sky = nearest ? skyFor(nearest.heat, dark) : calmSky(dark);
  const ridge = STRIP - 20;
  const orbs = width > 0 ? orbsOf(timed, { width, base: ridge, rise: ridge - 18 }) : [];
  const ids = new Set(tasks.map((t) => t.id));
  const spent = totals(expenses.filter((e) => ids.has(e.taskId)));
  const name = category?.name ?? 'بدون دسته';
  const state = nearest ? `${faNumber(open.length)} کار باز، نزدیک‌ترین ${nearest.big === 'امروز' ? 'امروز' : nearest.text}` : tasks.length > 0 ? 'همه انجام شده' : 'هنوز کاری ندارد';

  return (
    <View onLayout={onLayout} style={{ borderRadius: radius.large, overflow: 'hidden', backgroundColor: colors.surface }}>
      <Touch onPress={onOpen} accessibilityLabel={`${name}، ${state}`} sink={0.985} hoverStyle={{ opacity: 0.92 }}>
        <View style={{ height: STRIP, overflow: 'hidden' }}>
          {/* The hills are drawn by the scene, the suns by this card: there can be many. */}
          <SkyScene
            width={width}
            height={STRIP}
            horizon={ridge / STRIP}
            sky={sky}
            sun={orbs[0] && orbs[0].days >= 0 ? 0 : orbs[0] ? null : 0.5}
            sunPoint={orbs[0] && orbs[0].days >= 0 ? { x: orbs[0].x, y: orbs[0].y } : undefined}
            sunAt={0.5}
            sunRadius={9}
            seed={seedOf(category?.id ?? 'none')}
          />
          <Svg width={width} height={ridge} pointerEvents="none" style={{ position: 'absolute', top: 0 }}>
            {orbs.slice(1).map((orb) => (
              <Circle key={orb.tasks[0].id} cx={orb.x} cy={orb.y} r={orb.tasks.length > 1 ? 7.5 : 6} fill={skyFor(Math.max(0, orb.days), dark).sun} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={orb.tasks.length > 1 ? 3 : 0} />
            ))}
          </Svg>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingStart: 16, paddingVertical: 14, paddingEnd: endWidth + 16 }}>
          <View style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunken }}>
            {category ? <CategoryIcon name={category.icon} size={23} color={colors.ink} /> : <Icon name="tag" size={21} color={colors.inkSoft} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="heading" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="small" color="inkSoft">
              {state}
            </Text>
            {spent.length > 0 ? (
              <Text variant="small" color="inkFaint">
                {`خرج: ${spent.map((t) => moneyText(t.amount, t.currency)).join(' + ')}`}
              </Text>
            ) : null}
          </View>
        </View>
      </Touch>
      {end ? <View style={{ position: 'absolute', end: 12, top: STRIP, bottom: 0, justifyContent: 'center' }}>{end}</View> : null}
    </View>
  );
}
