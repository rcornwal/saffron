import { reviewParts, splitDestination } from '../domain/review-parts';
import { reviewDestination } from '../components/review-destination';
import { Amount } from '@/components/ui/amount';
import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { categoryInfo, categoryLabel } from '../domain/categories';
import { useFinance } from '../finance-provider';
import { Divider, ToneIcon, TextLink } from '../components/finance-ui';

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, recategorize } = useFinance();
  const theme = useTheme();
  const [changed, setChanged] = useState(false);
  const item = data.transactions.find((value) => value.id === id);
  if (!item)
    return (
      <Screen title="Transaction not found">
        <TextLink href={routes.transactions}>Back to transactions</TextLink>
      </Screen>
    );
  const category = categoryInfo(data, item.categoryId)!;
  const reviewed = item.originalAmountCents
    ? data.reviewedTransactions?.find((entry) => entry.id === item.id)
    : undefined;
  const rows = [
    ['Date', dateLabel(item.date, { month: 'long', day: 'numeric', year: 'numeric' })],
    ['Status', item.status === 'pending' ? 'Pending' : 'Posted'],
    ['Household member', item.member],
    [
      'Category',
      item.originalAmountCents
        ? 'Part of a split transaction'
        : item.splits
          ? 'Split across categories'
          : categoryLabel(data, item.categoryId),
    ],
  ];
  return (
    <Screen title={item.name}>
      <Card className="items-center gap-3 p-7">
        <ToneIcon icon={category.icon} tone={category.color} />
        <Amount>{money(item.amountCents)}</Amount>
        {!!item.originalAmountCents && (
          <Text className="text-xs text-muted-foreground">
            Spending from a {money(item.originalAmountCents)} transaction
          </Text>
        )}
        <Text className="text-xs text-muted-foreground">
          {item.status === 'pending' ? 'Pending purchase' : 'Posted purchase'}
        </Text>
      </Card>
      <Card>
        {rows.map(([label, value], index) => (
          <View key={label}>
            {index > 0 && <Divider />}
            <View className="flex-row justify-between gap-4 px-5 py-4">
              <Text className="min-w-0 flex-1 text-sm text-muted-foreground">{label}</Text>
              <Text className="max-w-[65%] shrink text-right text-sm font-medium">{value}</Text>
            </View>
          </View>
        ))}
      </Card>
      {reviewed && (
        <Section title="Original transaction allocation">
          <Card>
            {reviewParts(reviewed.classification, reviewed.amountCents).map((part, index) => {
              const destination = reviewDestination(data, splitDestination(part));
              return (
                <View key={index}>
                  {index > 0 && <Divider />}
                  <View className="flex-row justify-between gap-3 px-5 py-4">
                    <View className="min-w-0 flex-1 gap-1">
                      <Text className="text-sm">{destination.label}</Text>
                      <Text className="text-xs text-muted-foreground">{destination.type}</Text>
                    </View>
                    <Text className="text-sm tabular-nums">{money(part.amountCents)}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        </Section>
      )}
      {item.splits && (
        <Section title="Categories">
          <Card>
            {item.splits.map((split, index) => (
              <View key={split.categoryId}>
                {index > 0 && <Divider />}
                <View className="flex-row justify-between gap-3 px-5 py-4">
                  <Text className="flex-1 text-sm">{categoryLabel(data, split.categoryId)}</Text>
                  <Text className="text-sm tabular-nums">{money(split.amountCents)}</Text>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
      <Section title={item.splits ? 'Assign the full purchase to one category' : 'Change category'}>
        <Card>
          {data.categories.map((value, index) => (
            <View key={value.id}>
              {index > 0 && <Divider />}
              <Pressable
                role="radio"
                accessibilityLabel={categoryLabel(data, value.id)}
                accessibilityState={{ checked: value.id === item.categoryId }}
                onPress={() => {
                  recategorize(item.id, value.id);
                  setChanged(true);
                }}
                className="min-h-16 flex-row items-center gap-3 px-5 py-3 active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
              >
                <ToneIcon icon={value.icon} tone={categoryInfo(data, value.id)!.color} />
                <Text className="flex-1 text-sm">{categoryLabel(data, value.id)}</Text>
                {value.id === item.categoryId && (
                  <Icon name="check" size={20} color={theme.colors.primary} />
                )}
              </Pressable>
            </View>
          ))}
        </Card>
      </Section>
      {changed && (
        <Text accessibilityLiveRegion="polite" className="px-1 text-sm text-primary">
          Category updated.
        </Text>
      )}
      <TextLink href={routes.category(item.categoryId)}>
        {`View ${category.name.toLowerCase()} budget`}
      </TextLink>
    </Screen>
  );
}
