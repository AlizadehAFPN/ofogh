import { StatusBar } from 'expo-status-bar';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Task } from '@/data/model';
import { useData } from '@/data/store';
import { Horizon } from '@/features/horizon/Horizon';
import { taskOpener, useSelection } from '@/features/shell/selection';
import { newTask } from '@/features/shell/Shell';
import { useToTop } from '@/features/shell/toTop';
import { SyncBadge } from '@/features/sync/SyncBadge';
import { useNow, useToday } from '@/lib/clock';
import { faNumber } from '@/lib/format';
import { Button, CategoryIcon, Chip, Field, Icon, IconButton, isWeb, Text, Touch, useInsets, useLayout, useTheme, useWidth, type FieldRef } from '@/ui';

import { useCategoryOf, useExpensesByTask } from './hooks';
import { finishedTasks, matches, openSections, soonestFirst, type SectionKey } from './sections';
import { TaskCard } from './TaskCard';
import { TaskDetail } from './TaskDetail';

const SECTION_TITLES: Record<SectionKey, string> = {
  past: 'مهلتش گذشته',
  today: 'امروز',
  week: '۷ روز آینده',
  later: 'دورتر',
};

const ON_SKY = 'rgba(255, 255, 255, 0.18)';
/** Finished tasks are listed this many at a time. */
const DONE_PAGE = 12;

export function HomeScreen() {
  const { colors, dark } = useTheme();
  const { size, height: windowHeight, gutter } = useLayout();
  const insets = useInsets();
  const now = useNow();
  const today = useToday();
  const tasks = useData((s) => s.tasks);
  const categories = useData((s) => s.categories);
  const expensesOf = useExpensesByTask();
  const categoryOf = useCategoryOf();
  const selectedId = useSelection((s) => s.taskId);

  const [width, onLayout] = useWidth();
  const chosenFilter = useSelection((s) => s.filter);
  const setFilter = (filter: typeof chosenFilter) => useSelection.setState({ filter });
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [doneShown, setDoneShown] = useState(0);
  const field = useRef<FieldRef>(null);

  // A category deleted meanwhile must not keep hiding everything.
  const known = new Set(categories.map((c) => c.id));
  const filter = chosenFilter === null || chosenFilter === 'none' || known.has(chosenFilter) ? chosenFilter : null;

  const waiting = tasks.filter((t) => t.completedAt === null);
  const visible = tasks.filter((t) => matches(t, filter, query, known));
  const sections = openSections(visible, now, today);
  const done = finishedTasks(visible);
  // A search looks through finished tasks too, so they need not be opened first.
  const doneCount = query.trim() ? done.length : Math.min(done.length, doneShown);

  const heroHeight = Math.min(430, Math.max(size === 'phone' ? 330 : 340, windowHeight * 0.42)) + (size === 'phone' ? insets.top : 0);
  const scroller = useToTop<Animated.ScrollView>();
  const y = useSharedValue(0);
  const [covered, setCovered] = useState(false);
  const edge = heroHeight - insets.top - 40;
  const onScroll = useAnimatedScrollHandler((e) => {
    const before = y.get() > edge;
    y.set(e.contentOffset.y);
    if (before !== e.contentOffset.y > edge) scheduleOnRN(setCovered, !before);
  });
  const bar = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (y.get() - edge + 50) / 50)) }));

  // On a phone the search takes the place of the sky, or the keyboard would cover what it finds.
  const searchOnTop = searching && size === 'phone';
  const search = () => {
    setSearching(true);
    // Already open; when it opens it takes the focus itself.
    field.current?.focus();
  };
  const endSearch = () => {
    setSearching(false);
    setQuery('');
    if (searchOnTop) scroller.current?.scrollTo({ y: 0, animated: false });
  };
  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName);
      if (e.key !== '/' || typing || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      search();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const columns = width >= 700 ? 2 : 1;
  const beside = size === 'desktop';
  const open = taskOpener(beside);
  const focused = useIsFocused();
  const selected = tasks.find((t) => t.id === selectedId) ?? [...waiting].sort(soonestFirst)[0] ?? null;
  const count = (key: string | 'none') => waiting.filter((t) => matches(t, key, '', known)).length;
  const loose = count('none');

  const searchRow = searching ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 5 }}>
      <Field
        ref={field}
        label="جست‌وجو در کارها"
        placeholder="دنبال چه کاری می‌گردی؟"
        value={query}
        onChangeText={setQuery}
        onKeyPress={(e) => e.nativeEvent.key === 'Escape' && endSearch()}
        returnKeyType="search"
        autoFocus
        style={{ flex: 1, backgroundColor: colors.surface }}
      />
      <IconButton icon="close" label="بستن جست‌وجو" onPress={endSearch} color={colors.inkSoft} />
    </View>
  ) : null;

  // One card alone in a section takes the whole row.
  const card = (task: Task, _index: number, list: readonly Task[]) => (
    <Animated.View key={task.id} layout={LinearTransition.duration(260)} entering={FadeIn.duration(200)} style={{ width: columns === 2 && list.length > 1 ? '50%' : '100%', padding: 5 }}>
      <TaskCard
        task={task}
        category={categoryOf(task.categoryId)}
        expenses={expensesOf(task.id)}
        selected={beside && selected?.id === task.id}
        onOpen={open}
      />
    </Animated.View>
  );

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      {focused ? <StatusBar style={(covered || searchOnTop) && !dark ? 'dark' : 'light'} animated /> : null}
      <View style={{ flex: 1 }} onLayout={onLayout}>
        {searchOnTop ? <View style={{ paddingTop: insets.top + 10, paddingHorizontal: gutter - 5 }}>{searchRow}</View> : null}
        <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {searchOnTop ? null : (
            <Horizon
              tasks={waiting}
              width={width}
              height={heroHeight}
              top={size === 'phone' ? insets.top : 12}
              onOpen={open}
              actions={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <IconButton icon="search" label="جست‌وجو" onPress={search} color="#FFFFFF" background={ON_SKY} size={42} />
                  <SyncBadge color="#FFFFFF" background={ON_SKY} />
                  {size === 'phone' ? (
                    <IconButton icon="settings" label="تنظیمات" onPress={() => router.push('/settings')} color="#FFFFFF" background={ON_SKY} size={42} />
                  ) : null}
                </View>
              }
            />
          )}

          <View style={{ paddingHorizontal: gutter - 5, gap: 14, paddingTop: 12 }}>
            {searchOnTop ? null : searchRow}

            {categories.length > 0 && tasks.length > 0 ? (
              <Animated.ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -gutter + 5, flexGrow: 0 }}
                contentContainerStyle={{ gap: 8, paddingHorizontal: gutter, paddingVertical: 2 }}>
                <Chip label="همه" count={faNumber(waiting.length)} selected={filter === null} onPress={() => setFilter(null)} />
                {categories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    icon={(color) => <CategoryIcon name={c.icon} size={17} color={color} />}
                    count={count(c.id) ? faNumber(count(c.id)) : undefined}
                    selected={filter === c.id}
                    onPress={() => setFilter(filter === c.id ? null : c.id)}
                  />
                ))}
                {loose > 0 || filter === 'none' ? (
                  <Chip label="بدون دسته" count={faNumber(loose)} selected={filter === 'none'} onPress={() => setFilter(filter === 'none' ? null : 'none')} />
                ) : null}
              </Animated.ScrollView>
            ) : null}

            {tasks.length === 0 ? (
              <FirstTime />
            ) : sections.length === 0 && doneCount === 0 ? (
              <Quiet searching={query.trim() !== ''} filtered={filter !== null} />
            ) : null}

            {/* Not before the width is known: cards would be seen jumping from one column to two. */}
            {(width > 0 ? sections : []).map((section) => (
              <View key={`${section.key}${columns}`}>
                <SectionTitle title={SECTION_TITLES[section.key]} count={section.tasks.length} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{section.tasks.map(card)}</View>
              </View>
            ))}

            {done.length > 0 ? (
              <View>
                <Touch
                  onPress={() => setDoneShown(doneShown ? 0 : DONE_PAGE)}
                  accessibilityState={{ expanded: doneCount > 0 }}
                  accessibilityLabel={`انجام‌شده، ${faNumber(done.length)} کار`}
                  sink={0.99}>
                  <SectionTitle title="انجام‌شده" count={done.length} icon={<Icon name={doneCount ? 'up' : 'down'} size={14} color={colors.inkFaint} />} />
                </Touch>
                <View key={columns} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {done.slice(0, doneCount).map(card)}
                </View>
                {doneCount > 0 && doneCount < done.length ? (
                  <Button kind="quiet" label="قدیمی‌ترها" onPress={() => setDoneShown(doneShown + DONE_PAGE)} style={{ margin: 5 }} />
                ) : null}
              </View>
            ) : null}
          </View>
        </Animated.ScrollView>

        {size === 'phone' && !searchOnTop ? (
          <Animated.View
            pointerEvents="none"
            style={[
              { position: 'absolute', top: 0, start: 0, end: 0, height: insets.top + 40, justifyContent: 'flex-end', paddingBottom: 6, backgroundColor: colors.background },
              bar,
            ]}>
            <Text variant="strong" center>
              افق
            </Text>
          </Animated.View>
        ) : null}
      </View>

      {beside ? (
        <View style={{ width: 412, borderStartWidth: 1, borderStartColor: colors.line }}>
          {selected ? <TaskDetail key={selected.id} task={selected} pane /> : <EmptyPane />}
        </View>
      ) : null}
    </View>
  );
}

function SectionTitle({ title, count, icon }: { title: string; count: number; icon?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 7, paddingBottom: 6 }}>
      <Text variant="title" role="heading" style={{ fontSize: 21, lineHeight: 32 }}>
        {title}
      </Text>
      <Text variant="label" color="inkFaint">
        {faNumber(count)}
      </Text>
      {icon}
    </View>
  );
}

function FirstTime() {
  const { colors } = useTheme();
  const { size } = useLayout();
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 18, alignSelf: 'center', maxWidth: 440 }}>
      <Text variant="title" center>
        اولین کارت را بگذار روی افق
      </Text>
      <Text center color="inkSoft">
        هر کار یک خورشید است: دور که باشد بالا و آبی، نزدیک که شود پایین و سرخ.
      </Text>
      <View style={{ alignSelf: 'stretch', gap: 10, paddingVertical: 6 }}>
        {(
          [
            ['until', 'تا یک روز', 'مثل کار بانکی: زودتر هم می‌شود تمامش کرد.'],
            ['exact', 'فقط همان روز', 'مثل امتحان: زودتر نمی‌شود انجامش داد.'],
          ] as const
        ).map(([icon, title, text]) => (
          <View key={icon} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 20, backgroundColor: colors.surface }}>
            <Icon name={icon} size={20} color={colors.inkSoft} />
            <View style={{ flex: 1 }}>
              <Text variant="strong">{title}</Text>
              <Text variant="label" color="inkSoft">
                {text}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {/* On a phone the big plus of the tab bar is right below. */}
      {size === 'phone' ? null : <Button icon="plus" label="کار تازه" onPress={newTask} style={{ alignSelf: 'stretch' }} />}
    </View>
  );
}

function Quiet({ searching, filtered }: { searching: boolean; filtered: boolean }) {
  return (
    <View style={{ alignItems: 'center', gap: 4, paddingVertical: 28, paddingHorizontal: 20 }}>
      <Text variant="title" center>
        {searching ? 'چیزی پیدا نشد' : filtered ? 'این دسته خالی است' : 'همهٔ کارها تمام شد'}
      </Text>
      <Text center color="inkSoft">
        {searching ? 'با کلمهٔ دیگری امتحان کن.' : filtered ? 'کار بازی در این دسته نداری.' : 'تا کار بعدی، افق صاف است.'}
      </Text>
    </View>
  );
}

const EmptyPane = () => (
  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
    <Text center color="inkFaint">
      جزئیات کاری که انتخاب کنی اینجا می‌آید.
    </Text>
  </View>
);
