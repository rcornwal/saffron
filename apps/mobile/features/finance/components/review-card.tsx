import {
  destinationFromTarget,
  destinationId,
  mergeReviewParts,
  reviewPart,
  splitDestination,
} from '../domain/review-parts';
import { reviewDestinationOptions, createDestinationRoute } from './review-options';
import { CategoryPicker } from './category-picker';
import { useReviewFlow, initialReviewEditor } from '../review-flow-provider';
import { routes } from '@/lib/navigation/routes';
import { useRouter } from 'expo-router';
import { useTheme } from '@/components/theme/theme-provider';
import { Platform, View, useWindowDimensions } from 'react-native';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Amount } from '@/components/ui/amount';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { money, dateLabel } from '@/lib/format';
import { useFinance } from '../finance-provider';
import type { ReviewTransaction } from '../domain/types';
import { reviewSelection } from '../domain/review';
import { ToneIcon } from './finance-ui';
import { reviewDestination } from './review-destination';
export function ReviewCard({
  item,
  onAccept,
  onEdit,
  disabled = false,
  onPickerOpenChange,
}: {
  item: ReviewTransaction;
  onAccept: () => void;
  onEdit: () => void;
  disabled?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
}) {
  const { data, updateReview } = useFinance();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const height = Math.max(440, Math.min(600, Math.round(Math.min(width - 40, 448) / 0.73)));
  const selection = reviewSelection(item);
  const destination = reviewDestination(data, selection);
  const flow = useReviewFlow();
  const router = useRouter();
  const selectedId = selection.kind === 'split' ? '' : destinationId(selection);
  const options = selection.kind === 'split' ? [] : reviewDestinationOptions(data, selection.kind);
  function change(value: string, splitIndex?: number) {
    const part =
      selection.kind === 'split' && splitIndex !== undefined
        ? selection.splits[splitIndex]
        : undefined;
    const current = part ? splitDestination(part) : selection.kind === 'split' ? null : selection;
    if (!current) return;
    if (value === '__new__') {
      flow.setEdit(item.id, {
        ...initialReviewEditor(item),
        quickCreate: true,
        newPartKey: splitIndex !== undefined ? `split-${splitIndex}` : undefined,
      });
      router.push(routes.reviewCreate(createDestinationRoute(current.kind), item.id));
      return;
    }
    const destination = destinationFromTarget(current.kind, value);
    const classification =
      selection.kind === 'split' && splitIndex !== undefined
        ? mergeReviewParts(
            selection.splits.map((entry, index) =>
              index === splitIndex ? reviewPart(destination, entry.amountCents) : entry,
            ),
          )
        : destination;
    updateReview({ type: 'save-review-draft', id: item.id, classification });
  }

  return (
    <Card
      className="gap-6 rounded-[28px] p-6 sm:p-8"
      style={[
        { minHeight: height },
        Platform.OS === 'web'
          ? { boxShadow: theme.isDark ? '0px 16px 36px #00000050' : '0px 14px 32px #18181c18' }
          : {
              shadowColor: '#000000',
              shadowOpacity: theme.isDark ? 0.25 : 0.1,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
              elevation: 5,
            },
      ]}
    >
      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-xs text-muted-foreground">
            {dateLabel(item.date, { month: 'short', day: 'numeric', year: 'numeric' })} ·{' '}
            {item.bankStatus === 'posted' ? 'Posted' : 'Bank pending'}
          </Text>
          {
            <Button
              variant="outline"
              size="sm"
              disabled={disabled}
              onPress={() => {
                flow.setEdit(item.id, {
                  ...initialReviewEditor(item),
                  kind: 'split',
                  targetId: '',
                });
                router.push(routes.editReview(item.id));
              }}
            >
              <Icon name="split" size={15} color={theme.colors.primary} />
              <Text>{selection.kind === 'split' ? 'Edit split' : 'Split'}</Text>
            </Button>
          }
        </View>
        <Text variant="h2" className="text-2xl font-semibold">
          {item.name}
        </Text>
        <Amount>
          {item.direction === 'credit' ? '+' : ''}
          {money(item.amountCents)}
        </Amount>
        <Text className="text-sm text-muted-foreground">{item.account}</Text>
        <Text className="text-xs text-muted-foreground">{item.member}</Text>
      </View>
      <View className="flex-1 gap-4 border-t border-border/50 pt-5">
        <View className="flex-row items-center gap-3">
          <ToneIcon icon={destination.icon} tone={destination.tone} />
          <View className="min-w-0 flex-1 gap-1">
            {selection.kind !== 'savings' && selection.kind !== 'split' ? (
              <CategoryPicker
                label="Transaction destination"
                supportingText={destination.type}
                value={selectedId}
                options={[
                  ...options,
                  { value: '__new__', label: 'New', icon: 'plus', tone: 'purple' },
                ]}
                onChange={change}
                disabled={disabled}
                onOpenChange={onPickerOpenChange}
              />
            ) : (
              <>
                <Text className="text-sm font-semibold">{destination.label}</Text>
                <Text className="text-xs text-muted-foreground">{destination.type}</Text>
              </>
            )}
          </View>
        </View>
        {selection.kind === 'split' &&
          selection.splits.map((part, index) => {
            const destination = splitDestination(part);
            const label = reviewDestination(data, destination);
            return (
              <View
                key={`${destination.kind}-${index}`}
                className="flex-row items-center justify-between gap-3"
              >
                <View className="min-w-0 flex-1">
                  {destination.kind === 'savings' ? (
                    <>
                      <Text className="text-sm">Savings</Text>
                      <Text className="mt-1 text-xs text-muted-foreground">{label.type}</Text>
                    </>
                  ) : (
                    <CategoryPicker
                      label={`Split destination ${index + 1}`}
                      supportingText={label.type}
                      value={destinationId(destination)}
                      options={[
                        ...reviewDestinationOptions(data, destination.kind),
                        { value: '__new__', label: 'New', icon: 'plus', tone: 'purple' },
                      ]}
                      onChange={(value) => change(value, index)}
                      disabled={disabled}
                      onOpenChange={onPickerOpenChange}
                    />
                  )}
                </View>
                <Text className="text-sm tabular-nums">{money(part.amountCents)}</Text>
              </View>
            );
          })}
      </View>
      <View className="flex-row gap-3">
        <Button variant="outline" className="flex-1" disabled={disabled} onPress={onEdit}>
          <Text>Edit</Text>
        </Button>
        <Button className="flex-1" disabled={disabled} onPress={onAccept}>
          <Text>Accept</Text>
        </Button>
      </View>
    </Card>
  );
}
