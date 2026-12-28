import { router } from 'expo-router';

import { IconButton } from '@/ui';

import { syncNow, useSync } from './sync';

/** Where sync stands, in one icon. Touching it syncs now, or opens the settings when it is off. */
export function SyncBadge({ color, background }: { color: string; background: string }) {
  const { connected, running, error } = useSync();
  // Off is the ordinary state of someone with one device; it needs no icon asking for attention.
  if (!connected) return null;
  return (
    <IconButton
      icon={error ? 'cloudError' : running ? 'sync' : 'cloudOn'}
      label={error ? 'همگام‌سازی انجام نشد' : running ? 'در حال همگام‌سازی' : 'همگام است'}
      onPress={() => (error ? router.push('/settings') : void syncNow())}
      color={color}
      background={background}
      size={42}
    />
  );
}
