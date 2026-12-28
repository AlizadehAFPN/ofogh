import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { View } from 'react-native';

import { BottomBar, SideBar, TABS, useShortcuts } from '@/features/shell/Shell';
import { useLayout, useTheme } from '@/ui';

export default function TabsLayout() {
  const { size } = useLayout();
  const { colors } = useTheme();
  useShortcuts();
  const phone = size === 'phone';
  return (
    <Tabs style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, flexDirection: phone ? 'column' : 'row' }}>
        {phone ? null : <SideBar />}
        <TabSlot style={{ flex: 1 }} />
        {phone ? <BottomBar /> : null}
      </View>
      {/* Names the pages; the bars above are what is seen. */}
      <TabList style={{ display: 'none' }}>
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
      </TabList>
    </Tabs>
  );
}
