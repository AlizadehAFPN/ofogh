/** What the first page shows: which category, and on a wide screen whose details stand beside the list. */
import { router } from 'expo-router';
import { create } from 'zustand';

import type { Task } from '@/data/model';
import type { CategoryFilter } from '@/features/tasks/sections';

interface Selection {
  taskId: string | null;
  filter: CategoryFilter;
}

export const useSelection = create<Selection>()(() => ({ taskId: null, filter: null }));

/** Opens a task over the current page: a page on a phone, a window on a wide screen. */
export const openTaskPage = (task: Task): void => router.push({ pathname: '/task/[id]', params: { id: task.id } });

const selectTask = (task: Task): void => useSelection.setState({ taskId: task.id });

/** For the first page, which has room for the details beside the list on a wide screen. */
export const taskOpener = (beside: boolean) => (beside ? selectTask : openTaskPage);
