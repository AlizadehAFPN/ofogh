import { useState } from 'react';
import { View } from 'react-native';

import type { Category } from '@/data/model';
import { createCategory, deleteCategory, updateCategory } from '@/features/tasks/actions';
import { haptics } from '@/lib/haptics';
import { Button, CATEGORY_ICONS, CategoryIcon, closeDialog, Dialog, Field, Group, isWeb, toast, Touch, useTheme, useWidth } from '@/ui';

import { ICON_NAMES } from './iconNames';

const ICONS = Object.keys(CATEGORY_ICONS);

export function CategoryEditor({ category }: { category?: Category }) {
  const { colors } = useTheme();
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState(category?.icon ?? ICONS[0]);
  const [width, onLayout] = useWidth();
  const ready = name.trim() !== '';
  const gap = 8;
  const perRow = Math.max(6, Math.floor((width + gap) / (52 + gap)));
  const cell = width > 0 ? Math.floor((width - gap * (perRow - 1)) / perRow) : 0;

  const save = () => {
    if (!ready) return;
    haptics.success();
    if (category) updateCategory(category.id, { name: name.trim(), icon });
    else createCategory(name.trim(), icon);
    closeDialog();
  };

  return (
    <Dialog
      title={category ? 'ویرایش دسته' : 'دستهٔ تازه'}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {category ? (
            <Button
              kind="danger"
              icon="trash"
              label="پاک کردن"
              onPress={() => {
                toast(`دستهٔ «${category.name}» پاک شد؛ کارهایش ماندند`, { icon: 'trash', undo: deleteCategory(category) });
                closeDialog();
              }}
            />
          ) : null}
          <Button label="ذخیره" onPress={save} disabled={!ready} style={{ flex: 1 }} />
        </View>
      }>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ width: 58, height: 58, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action }}>
          <CategoryIcon name={icon} size={28} color={colors.onAction} />
        </View>
        <Field
          label="نام دسته"
          placeholder="مثلاً پیگیری‌های بانکی"
          value={name}
          onChangeText={setName}
          autoFocus={!category && isWeb}
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={isWeb ? save : undefined}
          style={{ flex: 1, minHeight: 58, fontSize: 17, backgroundColor: colors.surface }}
        />
      </View>
      <Group title="نشان">
        <View onLayout={onLayout} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {cell > 0
            ? ICONS.map((key) => {
                const selected = key === icon;
                return (
                  <Touch
                    key={key}
                    onPress={() => {
                      haptics.tap();
                      setIcon(key);
                    }}
                    accessibilityRole="radio"
                    accessibilityLabel={ICON_NAMES[key]}
                    accessibilityState={{ checked: selected }}
                    sink={0.88}
                    hoverStyle={selected ? undefined : { backgroundColor: colors.sunken }}
                    style={{ width: cell, height: cell, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.action : colors.surface }}>
                    <CategoryIcon name={key} size={24} color={selected ? colors.onAction : colors.inkSoft} />
                  </Touch>
                );
              })
            : null}
        </View>
      </Group>
    </Dialog>
  );
}
