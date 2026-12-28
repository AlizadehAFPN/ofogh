/** Small settings, read synchronously at start: SQLite on a phone, localStorage on the web (kv.web.ts). */
import Storage from 'expo-sqlite/kv-store';

export const kv = {
  getItem: (key: string): string | null => Storage.getItemSync(key),
  setItem: (key: string, value: string): void => Storage.setItemSync(key, value),
  removeItem: (key: string): void => {
    Storage.removeItemSync(key);
  },
  /** Only the web has other tabs. */
  onOtherTab: (_listener: (key: string) => void): void => {},
};
