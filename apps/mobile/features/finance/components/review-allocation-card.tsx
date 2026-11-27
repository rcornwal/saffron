import { savingsMovement } from '../domain/review';
import { View } from 'react-native';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { FormField } from '@/components/ui/form-field';
import { Slider } from '@/components/ui/slider';
import { money } from '@/lib/format';
import { parseMoney } from '@/lib/money-input';
import { useTheme } from '@/components/theme/theme-provider';
import type { FinanceSnapshot, ReviewDestination, ReviewTransaction } from '../domain/types';
import type { ReviewEditorPart } from '../review-editor-model';
import { destinationFromTarget } from '../domain/review-parts';
import { reviewDestination } from './review-destination';
import { CategoryPicker } from './category-picker';
import { reviewTypeOptions } from './review-options';
import { ReviewDestinationField } from './review-destination-field';
export function ReviewAllocationCard({
  part,
  index,
  totalCents,
  data,
  item,
  onChange,
  onRemove,
  onCreate,
}: {
  part: ReviewEditorPart;
  index: number;
  totalCents: number;
  data: FinanceSnapshot;
  item: ReviewTransaction;
  onChange: (part: ReviewEditorPart) => void;
  onRemove?: () => void;
  onCreate: () => void;
}) {
  const theme = useTheme();
  const amount = parseMoney(part.amount) ?? 0;
  const destination = destinationFromTarget(part.kind, part.targetId);
  const label =
    part.kind === 'savings'
      ? 'Savings'
      : part.targetId
        ? reviewDestination(data, destination).label
        : part.kind === 'category'
          ? 'a category'
          : part.kind === 'debt'
            ? 'a debt'
            : part.kind === 'subscription'
              ? 'a bill'
              : 'an income source';
  return (
    <Card className="w-full max-w-xl gap-6 p-6">
      <View className="flex-row items-start justify-between gap-3">
        <Text className="min-w-0 flex-1 text-[17px] font-semibold leading-6">
          {money(amount)}{' '}
          {part.kind === 'income' || (part.kind === 'savings' && savingsMovement(item) < 0)
            ? 'from'
            : 'towards'}{' '}
          {label}
        </Text>
        {onRemove && (
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={`Remove allocation ${index + 1}`}
            onPress={onRemove}
          >
            <Icon name="close" size={18} color={theme.colors.muted} />
          </Button>
        )}
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium">Transaction type</Text>
        <CategoryPicker
          label={`Allocation type ${index + 1}`}
          value={part.kind}
          options={reviewTypeOptions(item.direction)}
          onChange={(kind) =>
            onChange({ ...part, kind: kind as ReviewDestination['kind'], targetId: '' })
          }
        />
      </View>
      {part.kind === 'savings' ? (
        <Text className="text-sm leading-6 text-muted-foreground">
          Uses your savings distribution.
        </Text>
      ) : (
        <ReviewDestinationField
          data={data}
          kind={part.kind}
          label={`Allocation destination ${index + 1}`}
          value={part.targetId}
          onChange={(targetId) => onChange({ ...part, targetId })}
          onCreate={onCreate}
        />
      )}
      <View className="gap-2">
        <FormField
          label="Amount"
          accessibilityLabel={`Allocation amount ${index + 1}`}
          currency
          numeric
          value={part.amount}
          onChange={(value) => onChange({ ...part, amount: value })}
        />
        <Slider
          label={`Allocation slider ${index + 1}`}
          value={Math.max(0, Math.min(totalCents, amount))}
          max={totalCents}
          valueText={`${money(amount)} of ${money(totalCents)}`}
          onChange={(value) => onChange({ ...part, amount: (value / 100).toFixed(2) })}
        />
      </View>
    </Card>
  );
}
