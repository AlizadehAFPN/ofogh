/**
 * The path of the suns: today at the right where it meets the ridge, a month and more at the
 * left, high up. Near days get more room than far ones. Pure.
 */
import type { Task } from '@/data/model';
import { soonestFirst } from '@/features/tasks/sections';

/** Days at the far end of the path; anything later stands there too. */
const FAR = 45;

export interface ArcBox {
  width: number;
  /** The ridge line the path comes down to. */
  base: number;
  /** How far above it the path starts. */
  rise: number;
}

const EDGE_TODAY = 52;
const EDGE_FAR = 34;

export function arcPoint(days: number, { width, base, rise }: ArcBox): { x: number; y: number } {
  if (days < 0) return { x: width - 22, y: base + 6 };
  const u = Math.log(1 + Math.min(FAR, days)) / Math.log(1 + FAR);
  return { x: width - EDGE_TODAY - u * (width - EDGE_TODAY - EDGE_FAR), y: base - rise * Math.sin((u * Math.PI) / 2) };
}

/** The path as SVG, from today outwards. */
export function arcPath(box: ArcBox): string {
  return Array.from({ length: 25 }, (_, i) => {
    const { x, y } = arcPoint((1 + FAR) ** (i / 24) - 1, box);
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

export interface Orb {
  tasks: Task[];
  days: number;
  x: number;
  y: number;
}

/** Suns closer than this would overlap, so they become one with a number in it. */
const APART = 24;

export function orbsOf(tasks: readonly { task: Task; heat: number }[], box: ArcBox): Orb[] {
  const orbs: Orb[] = [];
  for (const { task, heat } of [...tasks].sort((a, b) => soonestFirst(a.task, b.task))) {
    const point = arcPoint(heat, box);
    const last = orbs[orbs.length - 1];
    if (last && (heat < 0) === (last.days < 0) && Math.hypot(last.x - point.x, last.y - point.y) < APART) last.tasks.push(task);
    else orbs.push({ tasks: [task], days: heat, ...point });
  }
  return orbs;
}

export const ARC_TICKS = [
  { days: 0, label: 'امروز' },
  { days: 3, label: '۳ روز' },
  { days: 7, label: 'هفته' },
  { days: 14, label: '۲ هفته' },
  { days: 30, label: 'ماه' },
] as const;
