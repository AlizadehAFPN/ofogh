/**
 * The colour of time. A deadline has a sky: clear blue while it is far, teal, then golden,
 * orange, and red on the day itself; after it, night. Colour in this app means only this, so
 * buttons, categories and money never use it.
 */
import { mix } from '../color';

/** Everything drawn in one deadline's colours. */
export interface Sky {
  /** The gradient, from the top of the sky down to the ridge. */
  top: string;
  mid: string;
  low: string;
  sun: string;
  /** The far and the near hills. White text is always readable on `ground`. */
  ridge: string;
  ground: string;
  /** The colour as text, readable on this deadline's own card. */
  accent: string;
  /** The card behind it: hardly tinted when far, warmer every day. */
  card: string;
  /** The unfilled part of a progress track on that card. */
  track: string;
}

/** days left · top · mid · low · sun · accent on light · accent on dark */
const KEYS: readonly (readonly [number, string, string, string, string, string, string])[] = [
  [-7, '#1A0A1E', '#4A0F2B', '#8E1B35', '#C2323F', '#A3122E', '#FF8A93'],
  [-0.6, '#24091F', '#7A1231', '#D22C3A', '#FF6A55', '#B3122F', '#FF8490'],
  [0, '#5A0E33', '#C41F36', '#FF5A3C', '#FFD9A0', '#BC1330', '#FF8080'],
  [1, '#6A1F4B', '#DB4030', '#FF8A45', '#FFE3A6', '#B42C16', '#FF8F73'],
  [3, '#6B3A63', '#E56F38', '#FFB85C', '#FFF0BF', '#A04408', '#FFA864'],
  [7, '#4C5B86', '#D99A4E', '#FFDB8A', '#FFF6D6', '#7D5805', '#F2C15A'],
  [14, '#1F6480', '#55A894', '#D9E8A8', '#FFFBE0', '#196B59', '#6FD3B4'],
  [30, '#12508A', '#3E9BC0', '#B5E6DC', '#FFFFFF', '#0F6090', '#6CC4EA'],
  [90, '#1B3F8F', '#4C84D0', '#BCDCF5', '#FFFFFF', '#2A5DB0', '#94BBF7'],
];

const NIGHT = '#050814';
const FIRST = KEYS[0][0];
const LAST = KEYS[KEYS.length - 1][0];

/** How much of the sky's colour the card takes: 5% far away, a quarter on the last day. */
function warmth(days: number): number {
  if (days >= 14) return 0.05;
  if (days >= 7) return 0.05 + ((14 - days) / 7) * 0.05;
  if (days >= 0) return 0.1 + ((7 - days) / 7) * 0.16;
  return 0.26;
}

const cache = new Map<string, Sky>();

/** `days` left; fractions are fine (a deadline that passed an hour ago is a little below 0). */
export function skyFor(days: number, dark: boolean): Sky {
  const d = Math.min(LAST, Math.max(FIRST, days));
  const key = `${d}|${dark}`;
  const known = cache.get(key);
  if (known) return known;

  let i = 1;
  while (KEYS[i][0] < d) i++;
  const from = KEYS[i - 1];
  const to = KEYS[i];
  const t = (d - from[0]) / (to[0] - from[0]);
  const at = (k: 1 | 2 | 3 | 4 | 5 | 6) => mix(from[k], to[k], t);

  const [top, mid, low] = [at(1), at(2), at(3)];
  const paper = dark ? '#151E34' : '#FFFFFF';
  const card = mix(paper, dark ? mid : low, dark ? warmth(d) * 0.7 : warmth(d));
  const accent = at(dark ? 6 : 5);
  const sky: Sky = {
    top,
    mid,
    low,
    sun: at(4),
    ridge: mix(mid, top, 0.55),
    ground: mix(top, NIGHT, 0.35),
    accent,
    card,
    track: mix(card, accent, dark ? 0.24 : 0.18),
  };
  cache.set(key, sky);
  return sky;
}

/** The sky of a finished task: all colour gone out of it, because its time no longer matters. */
export function calmSky(dark: boolean): Sky {
  return dark
    ? { top: '#1B2741', mid: '#2B3B5C', low: '#4A5F85', sun: '#C9D6EC', ridge: '#222F4C', ground: '#1A243C', accent: '#A9B8D3', card: '#121A2D', track: '#24304B' }
    : { top: '#8FA6BF', mid: '#B4C6D8', low: '#DDE7F0', sun: '#FFFFFF', ridge: '#8197B0', ground: '#5B7089', accent: '#4F6480', card: '#F4F8FB', track: '#D8E2EC' };
}

/** How high the sun stands: 1 at a month or more, 0 when it touches the ridge on the day. */
export function sunHeight(days: number): number {
  if (days <= 0) return 0;
  return Math.min(1, Math.log(1 + days) / Math.log(31));
}
