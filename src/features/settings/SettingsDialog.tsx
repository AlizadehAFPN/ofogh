import { useState } from 'react';
import { Linking, View } from 'react-native';

import { useSettings } from '@/data/settings';
import { allowReminders, canRemind } from '@/features/reminders/reminders';
import { SyncPanel } from '@/features/sync/SyncPanel';
import { useToday } from '@/lib/clock';
import { dayText, otherCalendar } from '@/lib/dates';
import { CURRENCIES, currencyName } from '@/lib/money';
import { Button, Dialog, Group, isWeb, radius, Segmented, Switch, Text, useLayout, useTheme } from '@/ui';

export function SettingsDialog() {
  const { colors } = useTheme();
  const { size } = useLayout();
  const { theme, calendar, currency, set } = useSettings();
  const today = useToday();
  return (
    <Dialog title="تنظیمات">
      <SyncPanel />

      <Group title="ظاهر">
        <Segmented
          label="ظاهر"
          options={[
            { value: 'system', label: 'مثل دستگاه', icon: size === 'phone' ? 'phone' : 'monitor' },
            { value: 'light', label: 'روشن', icon: 'sun' },
            { value: 'dark', label: 'تیره', icon: 'moon' },
          ]}
          value={theme}
          onChange={(value) => set({ theme: value })}
        />
      </Group>

      <Group title="تقویم اصلی">
        <Segmented
          label="تقویم اصلی"
          options={[
            { value: 'jalali', label: 'شمسی' },
            { value: 'gregorian', label: 'میلادی' },
          ]}
          value={calendar}
          onChange={(value) => set({ calendar: value })}
        />
        <Text variant="label" color="inkFaint">
          {`امروز ${dayText(today, calendar, true)}، کنارش ${dayText(today, otherCalendar(calendar), true)}`}
        </Text>
      </Group>

      <Group title="ارز هزینهٔ تازه">
        <Segmented label="ارز هزینهٔ تازه" options={CURRENCIES.map((c) => ({ value: c, label: currencyName(c) }))} value={currency} onChange={(value) => set({ currency: value })} />
      </Group>

      {canRemind ? <Reminders /> : null}

      {isWeb && size !== 'phone' ? (
        <Group title="میان‌برهای صفحه‌کلید">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {[
              ['N', 'کار تازه'],
              ['/', 'جست‌وجو'],
              ['Esc', 'بستن'],
            ].map(([key, label]) => (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ minWidth: 30, height: 28, paddingHorizontal: 8, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunken }}>
                  <Text variant="small" center>
                    {key}
                  </Text>
                </View>
                <Text variant="label" color="inkSoft">
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </Group>
      ) : null}
    </Dialog>
  );
}

function Reminders() {
  const { colors } = useTheme();
  const reminders = useSettings((s) => s.reminders);
  const set = useSettings((s) => s.set);
  const [problem, setProblem] = useState<'refused' | 'failed' | null>(null);

  const change = async (on: boolean) => {
    if (!on) return set({ reminders: false });
    try {
      const allowed = await allowReminders();
      setProblem(allowed ? null : 'refused');
      set({ reminders: allowed });
    } catch (e) {
      console.warn('Could not ask for permission:', e);
      setProblem('failed');
    }
  };

  return (
    <Group title="یادآوری">
      <View style={{ gap: 12, padding: 16, borderRadius: radius.large, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="strong">پیش از مهلت خبرم کن</Text>
            <Text variant="label" color="inkSoft">
              ساعت ۹ صبحِ سه روز قبل، یک روز قبل و همان روز. اگر کار ساعت دارد، یک ساعت قبلش هم.
            </Text>
          </View>
          <Switch label="یادآوری" value={reminders} onChange={(on) => void change(on)} />
        </View>
        {problem === 'failed' ? (
          <Text variant="label" color="danger">
            یادآوری روشن نشد. برنامه را ببند، دوباره باز کن و باز امتحان کن.
          </Text>
        ) : null}
        {problem === 'refused' ? (
          <>
            <Text variant="label" color="danger">
              اجازهٔ اعلان داده نشد. از تنظیمات گوشی روشنش کن.
            </Text>
            <Button kind="quiet" label="باز کردن تنظیمات گوشی" onPress={() => void Linking.openSettings()} />
          </>
        ) : null}
      </View>
    </Group>
  );
}
