/** Everything that changes tasks, categories and expenses. Deletions return a way back. */
import type { Category, Expense, Task } from '@/data/model';
import type { Scalar } from '@/data/records';
import { commit, newId, useData, type Edit } from '@/data/store';

export type TaskDraft = Pick<Task, 'title' | 'note' | 'categoryId' | 'due' | 'time' | 'mode' | 'total' | 'unit'>;

export function createTask(draft: TaskDraft): string {
  const id = newId();
  commit([{ kind: 'task', id, patch: { ...draft, done: 0, completedAt: null, createdAt: Date.now(), deleted: false } }]);
  return id;
}

export function updateTask(task: Task, draft: TaskDraft): void {
  const patch: Record<string, Scalar> = { ...draft };
  if (draft.total !== null && task.done > draft.total) patch.done = draft.total;
  // More parts were added to a finished task: it is open again.
  if (task.completedAt !== null && draft.total !== null && task.done < draft.total) patch.completedAt = null;
  commit([{ kind: 'task', id: task.id, patch }]);
}

/** Sets how many parts are done. With `finish`, reaching the last one completes the task. */
export function setDone(task: Task, done: number, finish: boolean): void {
  const total = task.total ?? 0;
  const next = Math.min(total, Math.max(0, done));
  commit([{ kind: 'task', id: task.id, patch: { done: next, completedAt: next >= total && finish ? (task.completedAt ?? Date.now()) : null } }]);
}

export function completeTask(task: Task): void {
  commit([{ kind: 'task', id: task.id, patch: { completedAt: Date.now(), ...(task.total === null ? {} : { done: task.total }) } }]);
}

/** Opens a finished task again, with the parts it had before (or one short of all of them). */
export function reopenTask(task: Task, done = task.total === null ? 0 : Math.max(0, task.total - 1)): void {
  commit([{ kind: 'task', id: task.id, patch: { completedAt: null, ...(task.total === null ? {} : { done }) } }]);
}

function remove(items: readonly Omit<Edit, 'patch'>[]): () => void {
  commit(items.map((item) => ({ ...item, patch: { deleted: true } })));
  return () => commit(items.map((item) => ({ ...item, patch: { deleted: false } })));
}

/** Deletes a task and what was spent on it. */
export function deleteTask(task: Task): () => void {
  const spent = useData.getState().expenses.filter((e) => e.taskId === task.id);
  return remove([{ kind: 'task', id: task.id }, ...spent.map((e) => ({ kind: 'expense' as const, id: e.id }))]);
}

export type ExpenseDraft = Pick<Expense, 'taskId' | 'amount' | 'currency' | 'note' | 'day'>;

export function addExpense(draft: ExpenseDraft): void {
  commit([{ kind: 'expense', id: newId(), patch: { ...draft, createdAt: Date.now(), deleted: false } }]);
}

export const updateExpense = (id: string, draft: ExpenseDraft): void => commit([{ kind: 'expense', id, patch: { ...draft } }]);

export const deleteExpense = (expense: Expense): (() => void) => remove([{ kind: 'expense', id: expense.id }]);

export function createCategory(name: string, icon: string): string {
  const id = newId();
  const last = useData.getState().categories.reduce((max, c) => Math.max(max, c.order), 0);
  commit([{ kind: 'category', id, patch: { name, icon, order: last + 1, deleted: false } }]);
  return id;
}

export const updateCategory = (id: string, patch: { name: string; icon: string }): void =>
  commit([{ kind: 'category', id, patch }]);

/** Its tasks stay, without a category. */
export const deleteCategory = (category: Category): (() => void) => remove([{ kind: 'category', id: category.id }]);

/** Swaps a category with its neighbour in the list. */
export function moveCategory(category: Category, by: -1 | 1): void {
  const { categories } = useData.getState();
  const order = categories.map((c) => c.id);
  const index = order.indexOf(category.id);
  const target = index + by;
  if (index < 0 || target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  commit(order.map((id, i) => ({ kind: 'category', id, patch: { order: i + 1 } })));
}
