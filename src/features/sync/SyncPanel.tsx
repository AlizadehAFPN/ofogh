import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';

import { useNow } from '@/lib/clock';
import { haptics } from '@/lib/haptics';
import { Button, Field, fonts, Group, Icon, radius, Text, toast, useTheme } from '@/ui';

import { formatCode, normalizeCode } from './code';
import { SyncError } from './engine';
import { readCode } from './link';
import { ERROR_TEXT, joinSync, lastSyncText, startSync, stopSync, syncAll, useSync } from './sync';

const messageOf = (e: unknown) => ERROR_TEXT[e instanceof SyncError ? e.kind : 'server'];

export function SyncPanel() {
  const connected = useSync((s) => s.connected);
  const [code, setCode] = useState<string | null>(null);
  return <Group title="همگام بین گوشی و وب">{connected ? <Connected code={code} onCode={setCode} /> : <Off onCode={setCode} />}</Group>;
}

function Off({ onCode }: { onCode: (code: string) => void }) {
  const { colors } = useTheme();
  const [joining, setJoining] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      haptics.success();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const join = () => {
    const code = normalizeCode(text);
    if (!code) return setError('کد همگام‌سازی ۲۴ حرف و رقم است.');
    void run(() => joinSync(code));
  };

  return (
    <View style={{ gap: 12, padding: 16, borderRadius: radius.large, backgroundColor: colors.surface }}>
      <Text variant="label" color="inkSoft">
        کارها الان فقط روی همین دستگاه هستند. با یک کد، بدون ایمیل و رمز، همه‌جا یکی می‌شوند.
      </Text>
      {joining ? (
        <>
          <Field
            label="کد همگام‌سازی"
            placeholder="کد ۲۴ حرفی"
            autoFocus
            value={text}
            onChangeText={(t) => {
              setText(t);
              setError(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            onSubmitEditing={join}
            style={{ textAlign: 'center', writingDirection: 'ltr' }}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="quiet" label="انصراف" onPress={() => setJoining(false)} disabled={busy} />
            <Button label="وصل شو" onPress={join} busy={busy} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <>
          <Button icon="key" label="ساختن کد" onPress={() => void run(async () => onCode(await startSync()))} busy={busy} />
          <Button kind="quiet" label="از قبل کد دارم" onPress={() => setJoining(true)} disabled={busy} />
        </>
      )}
      {error ? (
        <Text variant="label" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Connected({ code, onCode }: { code: string | null; onCode: (code: string | null) => void }) {
  const { colors } = useTheme();
  const now = useNow();
  const { running, error, lastSyncedAt } = useSync();
  const [leaving, setLeaving] = useState(false);

  const show = async () => {
    try {
      onCode(await readCode());
    } catch (e) {
      toast(messageOf(e), { icon: 'warning' });
    }
  };

  return (
    <View style={{ gap: 14, padding: 16, borderRadius: radius.large, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name={error ? 'cloudError' : 'cloudOn'} size={26} color={error ? colors.danger : colors.ink} />
        <View style={{ flex: 1 }}>
          <Text variant="strong">{error ? 'همگام نشد' : running ? 'در حال همگام‌سازی…' : 'همگام است'}</Text>
          <Text variant="label" color={error ? 'danger' : 'inkSoft'}>
            {error ? ERROR_TEXT[error] : lastSyncText(lastSyncedAt, Math.max(now, lastSyncedAt ?? 0))}
          </Text>
        </View>
      </View>

      {code ? (
        <View style={{ gap: 10 }}>
          <View style={{ padding: 14, borderRadius: radius.medium, backgroundColor: colors.sunken }}>
            <Text selectable center style={{ fontFamily: fonts.bold, fontSize: 17, letterSpacing: 0.8, writingDirection: 'ltr', direction: 'ltr' } as object}>
              {/* Two even lines rather than wherever it happens to break. */}
              {formatCode(code).replace(/^(.{14})-/, '$1\n')}
            </Text>
          </View>
          <Text variant="label" color="inkSoft">
            این کد را روی دستگاه دیگر وارد کن. هر کس کد را داشته باشد کارهایت را می‌بیند؛ جای امنی نگهش دار.
          </Text>
          <Button
            icon="copy"
            label="کپی کد"
            onPress={() => {
              void Clipboard.setStringAsync(formatCode(code)).then(() => toast('کد کپی شد', { icon: 'check' }));
            }}
          />
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Button kind="quiet" icon="sync" label="همگام کن" onPress={() => void syncAll()} disabled={running} style={{ flexGrow: 1 }} />
        <Button
          kind="quiet"
          icon="eye"
          label={code ? 'پنهان کردن کد' : 'نمایش کد'}
          onPress={() => (code ? onCode(null) : void show())}
          style={{ flexGrow: 1 }}
        />
      </View>
      {leaving ? (
        <View style={{ gap: 10 }}>
          <Text variant="label" color="inkSoft">
            کارها روی این دستگاه می‌مانند ولی دیگر همگام نمی‌شوند. اگر کد را جایی نداری، اول کپی‌اش کن.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="quiet" label="بماند" onPress={() => setLeaving(false)} style={{ flex: 1 }} />
            <Button
              kind="danger"
              label="قطع کن"
              onPress={() => {
                stopSync().then(
                  () => onCode(null),
                  (e: unknown) => toast(messageOf(e), { icon: 'warning' }),
                );
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : (
        <Button kind="danger" label="قطع همگام‌سازی" onPress={() => setLeaving(true)} />
      )}
    </View>
  );
}
