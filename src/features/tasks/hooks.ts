import { useMemo } from 'react';

import type { Category, Expense } from '@/data/model';
import { useData } from '@/data/store';

const NONE: Expense[] = [];

/** Every task's expenses, by task id. */
export function useExpensesByTask(): (taskId: string) => Expense[] {
  const expenses = useData((s) => s.expenses);
  const byTask = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const e of expenses) {
      const list = map.get(e.taskId);
      if (list) list.push(e);
      else map.set(e.taskId, [e]);
    }
    return map;
  }, [expenses]);
  return (taskId) => byTask.get(taskId) ?? NONE;
}

export function useCategoryOf(): (id: string | null) => Category | null {
  const categories = useData((s) => s.categories);
  return (id) => (id === null ? null : (categories.find((c) => c.id === id) ?? null));
}
