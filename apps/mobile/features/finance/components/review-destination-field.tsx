import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { FinanceSnapshot, ReviewDestination } from '../domain/types';
import { CategoryPicker } from './category-picker';
import { destinationLabels, reviewDestinationOptions } from './review-options';

export function ReviewDestinationField({
  data,
  kind,
  value,
  label = destinationLabels[kind],
  onChange,
  onCreate,
  onEditSource,
}: {
  data: FinanceSnapshot;
  kind: ReviewDestination['kind'];
  value: string;
  label?: string;
  onChange: (value: string) => void;
  onCreate: () => void;
  onEditSource?: () => void;
}) {
  const canEditSource = !!onEditSource && kind !== 'category' && kind !== 'income' && !!value;
  return (
    <View>
      {canEditSource ? (
        <View className="min-h-11 flex-row flex-wrap items-center justify-between gap-x-3">
          <Text className="text-sm font-medium">{destinationLabels[kind]}</Text>
          <Button variant="ghost" size="sm" onPress={onEditSource}>
            <Text className="text-primary">Edit source</Text>
          </Button>
        </View>
      ) : (
        <Text className="text-sm font-medium">{destinationLabels[kind]}</Text>
      )}
      <CategoryPicker
        label={label}
        placeholder="Choose a destination"
        value={value}
        options={[
          ...reviewDestinationOptions(data, kind),
          { value: '__new__', label: 'New', icon: 'plus', tone: 'purple' },
        ]}
        onChange={(next) => (next === '__new__' ? onCreate() : onChange(next))}
      />
    </View>
  );
}
