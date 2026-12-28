import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { ExpenseEditor } from '@/features/expenses/ExpenseEditor';
import { Missing } from '@/features/shell/Missing';

/** /expense adds one (?taskId= for a certain task); /expense?id= changes one. */
export default function ExpensePage() {
  const { id, taskId } = useLocalSearchParams<{ id?: string; taskId?: string }>();
  const expense = useData((s) => s.expenses.find((e) => e.id === id));
  if (id && !expense) return <Missing />;
  return <ExpenseEditor expense={expense} taskId={taskId} />;
}
