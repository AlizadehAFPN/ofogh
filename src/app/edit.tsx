import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { Missing } from '@/features/shell/Missing';
import { TaskEditor } from '@/features/tasks/TaskEditor';
import { isDayKey } from '@/lib/dates';

/** /edit makes a new task (?due=, ?category=); /edit?id= changes one. */
export default function EditPage() {
  const { id, due, category } = useLocalSearchParams<{ id?: string; due?: string; category?: string }>();
  const task = useData((s) => s.tasks.find((t) => t.id === id));
  if (id && !task) return <Missing />;
  return <TaskEditor task={task} due={isDayKey(due) ? due : undefined} categoryId={category} />;
}
