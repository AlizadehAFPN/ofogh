/** The frame around the four main pages: a bar at the bottom of a phone, at the side of anything wider. */
import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { Icon, IconButton, isWeb, radius, SkyScene, skyFor, Text, Touch, useInsets, useLayout, useTheme, type IconName } from '@/ui';

import { goToTop } from './toTop';

export const TABS = [
  { name: 'index', href: '/', label: 'افق', icon: 'horizon', active: 'horizonFill' },
  { name: 'calendar', href: '/calendar', label: 'تقویم', icon: 'calendar', active: 'calendarFill' },
  { name: 'expenses', href: '/expenses', label: 'هزینه‌ها', icon: 'wallet', active: 'walletFill' },
  { name: 'categories', href: '/categories', label: 'دسته‌ها', icon: 'shapes', active: 'shapesFill' },
] as const satisfies readonly { name: string; href: string; label: string; icon: IconName; active: IconName }[];

type Tab = (typeof TABS)[number];

export const newTask = () => router.push('/edit');

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** N on a keyboard starts a new task from any of the main pages. */
export function useShortcuts(): void {
  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || document.querySelector('[role="dialog"]')) return;
      // The same key on a Persian keyboard types «د».
      if (e.key.toLowerCase() === 'n' || e.key === 'د') {
        e.preventDefault();
        newTask();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function BottomBar() {
  const { colors } = useTheme();
  const insets = useInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 6,
        paddingHorizontal: 6,
        paddingBottom: Math.max(8, insets.bottom - 6),
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}>
      <BarItem tab={TABS[0]} />
      <BarItem tab={TABS[1]} />
      <View style={{ width: 72, alignItems: 'center' }}>
        <IconButton
          icon="plus"
          label="کار تازه"
          size={56}
          onPress={() => {
            haptics.step();
            newTask();
          }}
          color={colors.onAction}
          background={colors.action}
          style={{ marginTop: -22, boxShadow: `0 0 0 5px ${colors.surface}` }}
        />
      </View>
      <BarItem tab={TABS[2]} />
      <BarItem tab={TABS[3]} />
    </View>
  );
}

const BarItem = ({ tab }: { tab: Tab }) => (
  <TabTrigger name={tab.name} asChild>
    <BarItemFace tab={tab} />
  </TabTrigger>
);

function BarItemFace({ tab, isFocused, onPress, onLongPress }: TabTriggerSlotProps & { tab: Tab }) {
  const { colors } = useTheme();
  const color = isFocused ? colors.ink : colors.inkFaint;
  return (
    <Touch
      onPress={isFocused ? goToTop : onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: !!isFocused }}
      sink={0.92}
      style={{ flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <Icon name={isFocused ? tab.active : tab.icon} size={24} color={color} />
      <Text variant="small" center color={color} maxFontSizeMultiplier={1.15} style={{ fontSize: 11, lineHeight: 17 }}>
        {tab.label}
      </Text>
    </Touch>
  );
}

export function SideBar() {
  const { colors, dark } = useTheme();
  const { size } = useLayout();
  const insets = useInsets();
  const wide = size === 'desktop';
  return (
    // It scrolls only where it does not fit: a phone on its side, a very low window.
    <ScrollView
      role="navigation"
      alwaysBounceVertical={false}
      showsVerticalScrollIndicator={false}
      style={{ flexGrow: 0, width: wide ? 224 : 88, backgroundColor: colors.surface, borderEndWidth: 1, borderEndColor: colors.line }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top + 22,
        paddingBottom: insets.bottom + 16,
        paddingHorizontal: wide ? 14 : 12,
        gap: 6,
        alignItems: wide ? 'stretch' : 'center',
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: wide ? 6 : 0, paddingBottom: 18 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, overflow: 'hidden' }}>
          <SkyScene width={40} height={40} sky={skyFor(2, dark)} sun={0.22} horizon={0.66} sunAt={0.5} sunRadius={8.5} seed={1} />
        </View>
        {wide ? <Text variant="title">افق</Text> : null}
      </View>
      <Touch
        onPress={newTask}
        accessibilityLabel="کار تازه"
        hoverStyle={{ opacity: 0.88 }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          height: 50,
          width: wide ? undefined : 56,
          borderRadius: radius.medium,
          backgroundColor: colors.action,
          marginBottom: 14,
        }}>
        <Icon name="plus" size={18} color={colors.onAction} />
        {wide ? (
          <Text variant="strong" color={colors.onAction}>
            کار تازه
          </Text>
        ) : null}
      </Touch>
      {TABS.map((tab) => (
        <TabTrigger key={tab.name} name={tab.name} asChild>
          <SideItemFace tab={tab} wide={wide} />
        </TabTrigger>
      ))}
      <View style={{ flex: 1 }} />
      <SideRow icon="settings" label="تنظیمات" wide={wide} onPress={() => router.push('/settings')} />
    </ScrollView>
  );
}

const SideItemFace = ({ tab, wide, isFocused, onPress }: TabTriggerSlotProps & { tab: Tab; wide: boolean }) => (
  <SideRow icon={isFocused ? tab.active : tab.icon} label={tab.label} wide={wide} selected={!!isFocused} onPress={isFocused ? goToTop : onPress} />
);

function SideRow({
  icon,
  label,
  wide,
  selected = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  wide: boolean;
  selected?: boolean;
  onPress: TabTriggerSlotProps['onPress'];
}) {
  const { colors } = useTheme();
  const color = selected ? colors.ink : colors.inkSoft;
  return (
    <Touch
      onPress={onPress}
      accessibilityRole={selected ? 'tab' : 'button'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hoverStyle={selected ? undefined : { backgroundColor: colors.background }}
      style={{
        flexDirection: wide ? 'row' : 'column',
        alignItems: 'center',
        gap: wide ? 12 : 2,
        minHeight: wide ? 46 : 58,
        width: wide ? undefined : 64,
        justifyContent: wide ? 'flex-start' : 'center',
        paddingHorizontal: wide ? 14 : 0,
        borderRadius: 15,
        backgroundColor: selected ? colors.sunken : 'transparent',
      }}>
      <Icon name={icon} size={22} color={color} />
      <Text variant={selected ? 'strong' : 'label'} center={!wide} color={color} style={wide ? { fontSize: 14.5 } : { fontSize: 11, lineHeight: 17 }}>
        {label}
      </Text>
    </Touch>
  );
}
