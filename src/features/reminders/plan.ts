/** Which reminders a set of tasks needs, and when. Pure. */
import type { Task } from '@/data/model';
import { isReady } from '@/features/tasks/deadline';
import { addDays, dayKey, momentOf } from '@/lib/dates';
import { faDigits } from '@/lib/format';

export interface Reminder {
  taskId: string;
  at: number;
  title: string;
  body: string;
}

/** An iPhone keeps at most 64 waiting notifications for an app; the nearest ones matter most. */
export const MOST = 60;
const MORNING = '09:00';
const HOUR = 3_600_000;

/** On the mornings three days and one day before, on the day itself, and an hour before a set time. */
function forTask(task: Task): Reminder[] {
  const exact = task.mode === 'on';
  const on = (at: number, body: string): Reminder => ({ taskId: task.id, at, title: task.title, body });
  const morning = (before: number) => momentOf(addDays(task.due, -before), MORNING);
  const left = task.total === null || task.done >= task.total ? '' : ` ${faDigits(task.total - task.done)} ${task.unit} مانده.`;
  const list = [
    on(morning(3), `${exact ? 'سه روز دیگر روزش است.' : 'سه روز تا مهلتش مانده.'}${left}`),
    on(morning(1), `${exact ? 'فردا روزش است.' : 'فردا آخرین روز است.'}${left}`),
    on(morning(0), `${exact ? 'امروز روزش است' : 'امروز آخرین روز است'}${task.time ? `، ساعت ${faDigits(task.time)}` : ''}.${left}`),
  ];
  if (task.time) {
    const at = momentOf(task.due, task.time) - HOUR;
    // A task due at 9 or 10 in the morning needs this one instead of the morning's, not both.
    if (at <= morning(0)) list.pop();
    list.push(on(at, `یک ساعت دیگر، ساعت ${faDigits(task.time)}.`));
  }
  return list;
}

export function planReminders(tasks: readonly Task[], now: number): Reminder[] {
  const today = dayKey(now);
  return tasks
    .filter((t) => t.completedAt === null)
    .flatMap((t) => (isReady(t, today) ? forTask({ ...t, total: null }) : forTask(t)))
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MOST);
}
