import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { SelectField } from '@/components/ui/select-field';
import { routes } from '@/lib/navigation/routes';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import {
  categoryDeletionImpact,
  categoryLabel,
  validateCategoryDelete,
} from '../domain/categories';

export function CategoryDeleteDialog({
  id,
  visible,
  onClose,
}: {
  id: string;
  visible: boolean;
  onClose: () => void;
}) {
  const { data, deleteCategory } = useFinance();
  const router = useRouter();
  const [destination, setDestination] = useState('');
  const [error, setError] = useState<string | null>(null);
  const category = data.categories.find((item) => item.id === id);
  if (!category) return null;
  const impact = categoryDeletionImpact(data, id);
  const options = data.categories
    .filter((item) => validateCategoryDelete(data, id, item.id) === null)
    .map((item) => ({ value: item.id, label: categoryLabel(data, item.id) }));
  function remove() {
    const result = deleteCategory(id, destination || undefined);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onClose();
    router.replace(routes.categories);
  }
  return (
    <Dialog
      visible={visible}
      title={`Delete ${category.name}?`}
      onClose={onClose}
      description={
        impact.requiresDestination
          ? 'Choose where to move its activity and budget before deleting it. Household spending and the total monthly budget will stay the same.'
          : 'This category has no activity, subcategories, or budget. It will be removed.'
      }
    >
      {impact.requiresDestination && (
        <>
          <View className="gap-2 rounded-2xl bg-secondary p-4">
            <Text className="text-sm">
              {impact.transactionCount} direct{' '}
              {impact.transactionCount === 1 ? 'transaction' : 'transactions'} · {impact.eventCount}{' '}
              direct scheduled {impact.eventCount === 1 ? 'item' : 'items'}
            </Text>
            <Text className="text-sm">
              {money(impact.budgetCents, true)} budget assigned directly
            </Text>
            {impact.historicalMonthCount > 0 && (
              <Text className="text-sm">Past spending history will move too.</Text>
            )}
            {impact.children.length > 0 && (
              <Text className="text-sm">
                {impact.children.length}{' '}
                {impact.children.length === 1 ? 'subcategory will' : 'subcategories will'} move with
                existing budgets.
              </Text>
            )}
          </View>
          <View className="gap-2">
            <Text className="text-sm font-medium">Move to</Text>
            <SelectField
              label="Reassignment category"
              value={destination}
              onValueChange={(value) => {
                setDestination(value);
                setError(null);
              }}
              options={[{ value: '', label: 'Choose a category' }, ...options]}
            />
          </View>
          <Text className="text-xs leading-5 text-muted-foreground">
            Direct activity and budget move to the selected category. Subcategories become its
            subcategories and inherit its color. Budget groupings and safe-to-spend figures may
            change.
          </Text>
        </>
      )}
      {impact.requiresDestination && options.length === 0 && (
        <Text role="alert" className="text-sm text-destructive">
          No compatible destination is available. Move or rename conflicting subcategories first.
        </Text>
      )}
      {error && (
        <Text role="alert" className="text-sm text-destructive">
          {error}
        </Text>
      )}
      <View className="flex-row justify-end gap-3">
        <Button variant="outline" className="min-h-12" onPress={onClose}>
          <Text>Cancel</Text>
        </Button>
        <Button
          variant="destructive"
          className="min-h-12"
          disabled={impact.requiresDestination && !destination}
          onPress={remove}
        >
          <Text className="text-background">Delete category</Text>
        </Button>
      </View>
    </Dialog>
  );
}
