/** Where a task stands in time: how long is left, how to say it, and what pace is needed. Pure. */
import { DEFAULT_UNIT, type Task } from '@/data/model';
import { daysBetween, momentOf, type DayKey } from '@/lib/dates';
import { faDigits, faNumber } from '@/lib/format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export type Stage =
  /** The deadline has passed. */
  | 'past'
  /** It is today. */
  | 'today'
  /** One to seven days away. */
  | 'soon'
  | 'later';

export interface Deadline {
  /** Whole calendar days left; negative once past. */
  days: number;
  /** The same for colouring: slightly below zero when today's hour has passed. */
  heat: number;
  stage: Stage;
  /** The number (or word) that is shown large, and what follows it. */
  big: string;
  small: string;
  /** Both, for one line of text. */
  text: string;
}

export function deadlineOf(task: Pick<Task, 'due' | 'time' | 'mode'>, now: number, today: DayKey): Deadline {
  const days = daysBetween(today, task.due);
  if (days !== 0) {
    const past = days < 0;
    const big = faNumber(Math.abs(days));
    const small = past ? 'روز گذشته' : 'روز مانده';
    return { days, heat: days, stage: past ? 'past' : days <= 7 ? 'soon' : 'later', big, small, text: `${big} ${small}` };
  }
  if (task.time) {
    const left = momentOf(task.due, task.time) - now;
    const past = left < 0;
    const size = Math.abs(left);
    const inHours = size >= HOUR;
    const big = faNumber(inHours ? Math.floor(size / HOUR) : Math.max(1, Math.floor(size / MINUTE)));
    const small = `${inHours ? 'ساعت' : 'دقیقه'} ${past ? 'گذشته' : 'مانده'}`;
    return { days, heat: past ? -0.6 : 0, stage: past ? 'past' : 'today', big, small, text: `${big} ${small}` };
  }
  const small = task.mode === 'on' ? 'روزش است' : 'آخرین روز';
  return { days, heat: 0, stage: 'today', big: 'امروز', small, text: task.mode === 'on' ? 'امروز روزش است' : 'امروز آخرین روز است' };
}

/** An exam cannot be taken early: such a task can be finished on its day or after it, not before. */
export function canFinish(task: Pick<Task, 'mode' | 'due'>, today: DayKey): boolean {
  return task.mode === 'by' || daysBetween(today, task.due) <= 0;
}

/** All parts are done but the day has not come: studied, waiting for the exam. */
export function isReady(task: Task, today: DayKey): boolean {
  return task.completedAt === null && task.total !== null && task.done >= task.total && !canFinish(task, today);
}

/** "روزی ۲ مورد" or "هر ۳ روز یک مورد": what it takes to finish in time. Null when there is nothing to pace. */
export function paceText(task: Task, today: DayKey): string | null {
  if (task.total === null || task.completedAt !== null) return null;
  const left = task.total - task.done;
  const days = daysBetween(today, task.due);
  // The due day itself can be worked on, except the day of an exam.
  const available = task.mode === 'on' ? days : days + 1;
  if (left <= 0 || available <= 0) return null;
  const unit = task.unit || DEFAULT_UNIT;
  if (left >= available) return `روزی ${faDigits(Math.ceil(left / available))} ${unit}`;
  const every = Math.floor(available / left);
  return every === 1 ? `روزی ۱ ${unit}` : `هر ${faDigits(every)} روز ۱ ${unit}`;
}

export const progressText = (task: Task): string =>
  `${faDigits(task.done)} از ${faDigits(task.total ?? 0)} ${task.unit || DEFAULT_UNIT}`;
