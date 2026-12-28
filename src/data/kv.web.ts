/** Settings in the browser. A browser that refuses storage still runs; it only forgets the settings. */
const attempt = <T>(run: () => T, fallback: T): T => {
  try {
    return run();
  } catch {
    return fallback;
  }
};

export const kv = {
  getItem: (key: string): string | null => attempt(() => localStorage.getItem(`ofogh:${key}`), null),
  setItem: (key: string, value: string): void => attempt(() => localStorage.setItem(`ofogh:${key}`, value), undefined),
  removeItem: (key: string): void => attempt(() => localStorage.removeItem(`ofogh:${key}`), undefined),
  /** Hears of keys that another open tab of the site has written. */
  onOtherTab: (listener: (key: string) => void): void =>
    globalThis.addEventListener?.('storage', (event) => {
      if (event.key?.startsWith('ofogh:')) listener(event.key.slice('ofogh:'.length));
    }),
};
