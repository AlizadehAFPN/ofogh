import { useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { CategoryEditor } from '@/features/categories/CategoryEditor';
import { Missing } from '@/features/shell/Missing';

export default function CategoryPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const category = useData((s) => s.categories.find((c) => c.id === id));
  if (id && !category) return <Missing />;
  return <CategoryEditor category={category} />;
}
