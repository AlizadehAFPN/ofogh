import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useData } from '@/data/store';
import { Missing } from '@/features/shell/Missing';
import { TaskDetail } from '@/features/tasks/TaskDetail';
import { isWeb, useLayout, Window } from '@/ui';

export default function TaskPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useData((s) => s.tasks.find((t) => t.id === id));
  const { size } = useLayout();
  const focused = useIsFocused();
  if (!task) return <Missing />;
  if (isWeb && size !== 'phone') {
    return (
      <Window label={task.title} height={780}>
        <TaskDetail task={task} />
      </Window>
    );
  }
  return (
    <>
      {focused ? <StatusBar style="light" /> : null}
      <TaskDetail task={task} />
    </>
  );
}
