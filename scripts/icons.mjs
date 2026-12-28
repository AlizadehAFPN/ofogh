/** Picks the icons the app uses out of Phosphor (MIT) into src/ui/icons.gen.ts: `yarn icons`. */
import { readFileSync, writeFileSync } from 'node:fs';

/** Interface icons: name → Phosphor file and weight. */
const UI = {
  horizon: 'sun-horizon:regular', horizonFill: 'sun-horizon:fill',
  calendar: 'calendar-blank:regular', calendarFill: 'calendar-blank:fill',
  wallet: 'wallet:regular', walletFill: 'wallet:fill',
  shapes: 'squares-four:regular', shapesFill: 'squares-four:fill',
  plus: 'plus:bold', minus: 'minus:bold', check: 'check:bold', close: 'x:bold',
  back: 'arrow-right:bold', forward: 'caret-left:bold', previous: 'caret-right:bold', down: 'caret-down:bold', up: 'caret-up:bold',
  search: 'magnifying-glass:bold', settings: 'gear-six:regular', sync: 'arrows-clockwise:bold',
  cloudOn: 'cloud-check:regular', cloudOff: 'cloud-slash:regular', cloudError: 'cloud-warning:regular',
  edit: 'pencil-simple:regular', trash: 'trash:regular', undo: 'arrow-counter-clockwise:bold',
  until: 'arrow-line-left:bold', exact: 'push-pin:fill', clock: 'clock:regular', repeat: 'gauge:regular', note: 'note:regular', list: 'list-checks:regular',
  copy: 'copy:regular', eye: 'eye:regular', key: 'key:regular', bell: 'bell-simple:regular', monitor: 'monitor:regular', phone: 'device-mobile:regular',
  sun: 'sun:regular', moon: 'moon:regular', warning: 'warning-circle:regular', tag: 'tag:regular', sparkle: 'sparkle:fill',
};

/** Icons a category can have, in the order they are offered. */
const CATEGORY = [
  'user', 'users-three', 'house', 'bank', 'credit-card', 'piggy-bank', 'receipt', 'hand-coins', 'briefcase', 'laptop', 'code', 'chart-line-up',
  'graduation-cap', 'book-open', 'exam', 'identification-card', 'scales', 'stamp', 'file-text', 'envelope', 'phone', 'chat-circle', 'heartbeat', 'pill',
  'tooth', 'barbell', 'fork-knife', 'shopping-cart', 'gift', 'baby', 'paw-print', 'plant', 'car', 'gas-pump', 'wrench', 'lightning',
  'airplane', 'suitcase', 'map-pin', 'globe', 'camera', 'music-notes', 'paint-brush', 'film-strip', 'game-controller', 'lightbulb', 'star', 'flag',
];

const paths = (name, weight) => {
  const file = weight === 'regular' ? name : `${name}-${weight}`;
  const svg = readFileSync(new URL(`../node_modules/@phosphor-icons/core/assets/${weight}/${file}.svg`, import.meta.url), 'utf8');
  const found = [...svg.matchAll(/<path ([^>]*?)\/?>/g)].map(([, attributes]) => {
    const d = /\bd="([^"]+)"/.exec(attributes)[1];
    return /opacity="0?\.2"/.test(attributes) ? { d, faint: true } : { d };
  });
  if (found.length === 0) throw new Error(`No path in ${file}`);
  return found;
};

const literal = (list) => `[${list.map(({ d, faint }) => `{ d: '${d}'${faint ? ', faint: true' : ''} }`).join(', ')}]`;
const ui = Object.entries(UI).map(([key, value]) => `  ${key}: ${literal(paths(...value.split(':')))},`);
const category = CATEGORY.map((name) => `  '${name}': ${literal(paths(name, 'duotone'))},`);

writeFileSync(
  new URL('../src/ui/icons.gen.ts', import.meta.url),
  `// Made by scripts/icons.mjs from Phosphor Icons (MIT). Do not edit.
export interface IconPath { d: string; faint?: boolean }

export const UI_ICONS = {
${ui.join('\n')}
} satisfies Record<string, IconPath[]>;

export const CATEGORY_ICONS = {
${category.join('\n')}
} satisfies Record<string, IconPath[]>;

export type IconName = keyof typeof UI_ICONS;
export type CategoryIconName = keyof typeof CATEGORY_ICONS;
`,
);
console.log(`${ui.length} interface icons, ${category.length} category icons`);
