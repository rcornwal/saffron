import { useReviewReturn } from '../use-review-return';
import { FormField } from '@/components/ui/form-field';
import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { FormActions } from '@/components/ui/form-actions';
import { ColorPicker } from '@/components/ui/color-picker';
import { Dialog } from '@/components/ui/dialog';
import { CategoryPicker } from '../components/category-picker';
import { useTheme } from '@/components/theme/theme-provider';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import {
  UNCATEGORIZED_ID,
  childCategories,
  rootCategories,
  validateCategorySave,
} from '../domain/categories';
import type { CategoryDraft } from '../domain/types';
import { TextLink } from '../components/finance-ui';
import { CategoryDeleteDialog } from '../components/category-delete-dialog';

export default function CategoryEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; parent?: string }>();
  const { data, saveCategory } = useFinance();
  const router = useRouter();
  const reviewReturn = useReviewReturn();
  const theme = useTheme();
  const existing = data.categories.find((item) => item.id === params.id);
  const newId = useRef(
    `category-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
  ).current;
  const id = params.id ?? newId;
  const [draft, setDraft] = useState<CategoryDraft>(() => ({
    name: existing?.name ?? '',
    color: existing?.color ?? 'purple',
    parentId: existing?.parentId ?? params.parent ?? null,
  }));
  const [error, setError] = useState<string | null>(null);
  const [confirmParent, setConfirmParent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const parent = data.categories.find((item) => item.id === draft.parentId);
  const children = childCategories(data, id);
  if ((params.id && !existing) || id === UNCATEGORIZED_ID)
    return (
      <Screen title={id === UNCATEGORIZED_ID ? 'Uncategorized' : 'Category not found'}>
        <Text className="text-sm text-muted-foreground">
          {id === UNCATEGORIZED_ID
            ? 'Uncategorized is kept as the fallback category.'
            : 'This category is no longer available.'}
        </Text>
        <TextLink href={routes.categories}>Back to categories</TextLink>
      </Screen>
    );
  function commit() {
    const result = saveCategory(id, draft);
    if (!result.ok) {
      setConfirmParent(false);
      setError(result.message);
      return;
    }
    setConfirmParent(false);
    if (!reviewReturn.saved('category', result.id)) router.replace(routes.category(result.id));
  }
  function submit() {
    const message = validateCategorySave(data, id, draft);
    if (message) {
      setError(message);
      return;
    }
    if ((existing?.parentId ?? null) !== draft.parentId) {
      setConfirmParent(true);
      return;
    }
    commit();
  }
  function cancel() {
    if (!reviewReturn.cancel()) router.replace(existing ? routes.category(id) : routes.categories);
  }
  return (
    <Screen
      title={existing ? 'Edit category' : 'New category'}
      subtitle={existing?.name}
      onBack={reviewReturn.active ? cancel : undefined}
    >
      <Card className="w-full max-w-xl gap-6 p-6">
        <FormField
          label="Category name"
          value={draft.name}
          placeholder="e.g. Groceries"
          autoCapitalize="words"
          autoCorrect={false}
          onChange={(name) => {
            setDraft((current) => ({ ...current, name }));
            setError(null);
          }}
          onSubmitEditing={submit}
        />
        <View className="gap-2">
          <Text className="text-sm font-medium">Parent category</Text>
          {!existing && (
            <Text className="text-xs leading-5 text-muted-foreground">
              You can group this category under another, like 'Doordash' under 'Food'.
            </Text>
          )}
          <CategoryPicker
            label="Parent category"
            value={draft.parentId ?? ''}
            disabled={children.length > 0}
            onChange={(value) => {
              setDraft((current) => ({ ...current, parentId: value || null }));
              setError(null);
            }}
            options={[
              { value: '', label: 'None', icon: 'categories', tone: 'purple' },
              ...rootCategories(data)
                .filter(
                  (item) =>
                    item.id !== id &&
                    (!reviewReturn.active || !['debt', 'savings'].includes(item.id)),
                )
                .map((item) => ({
                  value: item.id,
                  label: item.name,
                  icon: item.icon,
                  tone: item.color,
                })),
            ]}
          />
          {children.length > 0 && (
            <Text className="text-xs leading-5 text-muted-foreground">
              Move this category’s subcategories first to choose a parent.
            </Text>
          )}
        </View>
        <View className="gap-3">
          <Text className="text-sm font-medium">Color</Text>
          {parent ? (
            <View className="flex-row items-center gap-3 rounded-xl bg-secondary p-4">
              <View
                className="h-6 w-6 rounded-full"
                style={{ backgroundColor: theme.tones[parent.color] }}
              />
              <Text className="flex-1 text-sm text-muted-foreground">
                Inherits {parent.name}’s color.
              </Text>
            </View>
          ) : (
            <>
              <ColorPicker
                label="Category color"
                value={draft.color}
                onChange={(color) => setDraft((current) => ({ ...current, color }))}
              />
              {children.length > 0 && (
                <Text className="text-xs text-muted-foreground">
                  Color changes also apply to its subcategories.
                </Text>
              )}
            </>
          )}
        </View>
        {error && (
          <Text role="alert" className="text-sm leading-5 text-destructive">
            {error}
          </Text>
        )}
        <FormActions
          onCancel={cancel}
          onSave={submit}
          saveLabel={existing ? 'Save changes' : 'Create category'}
        />
      </Card>
      {existing && (
        <Button
          variant="ghost"
          className="min-h-12 self-start"
          onPress={() => setConfirmDelete(true)}
        >
          <Text className="text-destructive">Delete category</Text>
        </Button>
      )}
      <Dialog
        visible={confirmParent}
        title={existing ? 'Change parent category?' : 'Create subcategory?'}
        onClose={() => setConfirmParent(false)}
        description={`This changes how spending and budgets are grouped. ${parent ? `${draft.name.trim()} will be included in ${parent.name}, and inherit its color.` : `${draft.name.trim()} will become a top-level category with its own color.`} Existing activity and budget amounts stay with the category and are counted once. Household spending and total budget will not change.`}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" className="min-h-12" onPress={() => setConfirmParent(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button className="min-h-12" onPress={commit}>
            <Text>{existing ? 'Confirm change' : 'Create subcategory'}</Text>
          </Button>
        </View>
      </Dialog>
      <CategoryDeleteDialog
        id={id}
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}
