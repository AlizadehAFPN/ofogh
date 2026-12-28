/** Sorting the tasks into the parts of the list. Pure. */
import type { Task } from '@/data/model';
import { daysBetween, type DayKey } from '@/lib/dates';
import { foldText } from '@/lib/format';

import { deadlineOf } from './deadline';

export type SectionKey = 'past' | 'today' | 'week' | 'later';

export interface Section {
  key: SectionKey;
  tasks: Task[];
}

/** `null` is every category, `none` the tasks without one. */
export type CategoryFilter = string | 'none' | null;

export function soonestFirst(a: Task, b: Task): number {
  // A task with an hour comes before one that has the whole day.
  return a.due.localeCompare(b.due) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.createdAt - b.createdAt;
}

export function matches(task: Task, filter: CategoryFilter, query: string, known: ReadonlySet<string>): boolean {
  const category = task.categoryId && known.has(task.categoryId) ? task.categoryId : 'none';
  if (filter !== null && category !== filter) return false;
  const wanted = foldText(query);
  return wanted === '' || foldText(`${task.title} ${task.note}`).includes(wanted);
}

export function openSections(tasks: readonly Task[], now: number, today: DayKey): Section[] {
  const groups: Record<SectionKey, Task[]> = { past: [], today: [], week: [], later: [] };
  for (const task of tasks) {
    if (task.completedAt !== null) continue;
    const { stage } = deadlineOf(task, now, today);
    groups[stage === 'soon' ? 'week' : stage].push(task);
  }
  return (['past', 'today', 'week', 'later'] as const)
    .map((key) => ({ key, tasks: groups[key].sort(soonestFirst) }))
    .filter((section) => section.tasks.length > 0);
}

export const finishedTasks = (tasks: readonly Task[]): Task[] =>
  tasks.filter((t) => t.completedAt !== null).sort((a, b) => b.completedAt! - a.completedAt!);

/** Open tasks due in a span of days, inclusive. */
export const dueBetween = (tasks: readonly Task[], from: DayKey, to: DayKey): Task[] =>
  tasks.filter((t) => daysBetween(from, t.due) >= 0 && daysBetween(t.due, to) >= 0);
