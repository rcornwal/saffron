import { Amount } from '@/components/ui/amount';
import { Link, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { money, dateLabel } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { categorySummary, monthProgress, spendabilitySummary } from '../domain/selectors';
import { rootCategories, categoryMembers } from '../domain/categories';
import { CategoryPaceBadge } from '../components/category-pace-badge';
import { Divider, EventRow, TextLink, RowLink } from '../components/finance-ui';
import { routes } from '@/lib/navigation/routes';

export default function SpendabilityScreen() {
  const { category: categoryId } = useLocalSearchParams<{ category?: string }>();
  const { data } = useFinance();
  const scope = spendabilitySummary(data, categoryId) ?? spendabilitySummary(data)!;
  const { household, category } = scope;
  const pausedCategory = scope.pause
    ? data.categories.find((item) => item.id === scope.pause!.id)
    : null;
  const paceCategories = rootCategories(data).filter((root) =>
    categoryMembers(data, root.id).some((item) => item.kind === 'flexible' && item.budgetCents > 0),
  );
  const exactMoney = (value: number) => money(value, value % 100 === 0);
  const pausedBudget = pausedCategory ? categorySummary(data, pausedCategory.id) : null;
  const pauseExplanation = pausedBudget
    ? scope.pause?.label === 'Over Budget'
      ? `${pausedBudget.name} is ${exactMoney(pausedBudget.spentCents - pausedBudget.budgetCents)} over its monthly budget.`
      : scope.pause?.label === 'Slow Down'
        ? `${pausedBudget.name} has spent ${exactMoney(pausedBudget.spentCents)}; about ${money(Math.round(pausedBudget.budgetCents * monthProgress(data)), true)} was planned by today.`
        : `${pausedBudget.name} has no monthly budget. Set one to get a spending recommendation.`
    : null;
  const rows = [
    ['Household cash available now', data.cash.availableCents],
    [`Payments due by ${dateLabel(household.horizonDate)}`, -household.committedCents],
    ['Minimum cash to keep', -data.cash.reserveCents],
    ['Cash left for spending', household.availableCents],
  ] as const;
  return (
    <Screen
      title="Safe to Spend"
      subtitle={`${category ? category.name : 'Household total'} · Until ${dateLabel(household.horizonDate)}`}
    >
      <Card className="gap-3 p-6">
        <Amount className="text-primary">{exactMoney(scope.safeCents)}</Amount>
        <Text className="text-sm leading-6 text-muted-foreground">
          {scope.pause?.label === 'Over Budget'
            ? `${pausedCategory?.name ?? 'This category'} is over budget. No extra spending is recommended.`
            : scope.pause?.label === 'Slow Down'
              ? `${pausedCategory?.name ?? 'This category'} is ahead of pace. Let it catch up before spending more.`
              : scope.pause?.label === 'No Budget'
                ? 'Set a budget before we recommend spending here.'
                : category
                  ? `Room to spend in ${category.name}, while staying on pace and within your available cash.`
                  : 'Recommended across categories that are on track, after payments and your cash cushion.'}
        </Text>
      </Card>
      <Section title="Shared household cash">
        <Card>
          {rows.map(([label, amount], index) => (
            <View key={label}>
              {index > 0 && <Divider />}
              <View className="flex-row items-center justify-between gap-5 px-5 py-4">
                <Text className="flex-1 text-sm">{label}</Text>
                <Text className="text-sm font-medium tabular-nums">{exactMoney(amount)}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>
      {category ? (
        <Section title={`Available for ${category.name}`}>
          <Card className="gap-4 p-5">
            <View className="flex-row justify-between gap-3">
              <Text className="flex-1 text-sm">Household safe-to-spend total</Text>
              <Text className="text-sm font-medium">{exactMoney(household.safeCents)}</Text>
            </View>
            <View className="flex-row justify-between gap-3">
              <Text className="flex-1 text-sm">Everyday budget left in {category.name}</Text>
              <Text className="text-sm font-medium">{exactMoney(scope.remainingCents)}</Text>
            </View>
            {scope.reservedCents > 0 && (
              <View className="flex-row justify-between gap-3">
                <Text className="flex-1 text-sm">Reserved later this month</Text>
                <Text className="text-sm font-medium">{exactMoney(scope.reservedCents)}</Text>
              </View>
            )}
            <View className="flex-row justify-between gap-3">
              <Text className="flex-1 text-sm">
                Room to stay on pace until {dateLabel(household.horizonDate)}
              </Text>
              <Text className="text-sm font-medium">{exactMoney(scope.paceRoomCents)}</Text>
            </View>
            <Text className="text-xs leading-5 text-muted-foreground">
              {pauseExplanation
                ? pauseExplanation
                : 'Limited by this category’s pace, remaining budget, and shared household cash.'}
            </Text>
            <View className="flex-row flex-wrap items-center gap-3">
              {scope.pause && (
                <Link href={routes.editBudget(scope.pause.id)} asChild>
                  <Button variant="outline">
                    <Text>
                      {scope.pause.label === 'No Budget' ? 'Set budget' : 'Review budget'}
                    </Text>
                  </Button>
                </Link>
              )}
              <TextLink href={routes.category(category.id)}>View category</TextLink>
            </View>
          </Card>
        </Section>
      ) : (
        <Card className="gap-4 p-5">
          <View className="flex-row justify-between gap-3">
            <Text className="flex-1 text-sm">Everyday-spending budget remaining</Text>
            <Text className="text-sm font-medium">
              {exactMoney(household.flexibleBudgetRemainingCents)}
            </Text>
          </View>
          {household.flexibleCommittedCents > 0 && (
            <View className="flex-row justify-between gap-3">
              <Text className="flex-1 text-sm">Reserved within that budget</Text>
              <Text className="text-sm font-medium">
                {exactMoney(household.flexibleCommittedCents)}
              </Text>
            </View>
          )}
          <View className="flex-row justify-between gap-3">
            <Text className="flex-1 text-sm">Total monthly budget remaining</Text>
            <Text className="text-sm font-medium">{exactMoney(household.remainingCents)}</Text>
          </View>
          <Text className="text-xs leading-5 text-muted-foreground">
            The monthly total also includes money planned for bills, debt payments, and savings. It
            isn’t all available for everyday spending.
          </Text>
        </Card>
      )}
      {!category && (
        <Section title="Spending room by category">
          <Card>
            {paceCategories.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <RowLink href={routes.spendability(item.id)}>
                  <View className="min-w-0 flex-1 gap-2">
                    <Text className="text-sm font-medium">{item.name}</Text>
                    {household.paceBlocks[item.id] && <CategoryPaceBadge id={item.id} />}
                  </View>
                  <Text className="text-sm font-medium">
                    {exactMoney(
                      Math.min(household.safeCents, household.categoryPaceRooms[item.id] ?? 0),
                    )}
                  </Text>
                </RowLink>
              </View>
            ))}
          </Card>
          <Text className="px-1 text-xs leading-5 text-muted-foreground">
            Ahead-of-pace categories are paused. These amounts share the same household cash.
          </Text>
        </Section>
      )}
      <Section title="Payments included">
        <Card>
          {household.commitments.length ? (
            household.commitments.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <EventRow item={item} />
              </View>
            ))
          ) : (
            <Text className="p-5 text-sm text-muted-foreground">
              No payments are scheduled before this date.
            </Text>
          )}
        </Card>
      </Section>
      {household.payday && household.horizonIsPayday && (
        <Card className="gap-2 p-5">
          <Text className="font-medium">What changes next</Text>
          <Text className="text-sm leading-6 text-muted-foreground">
            {household.payday.name} is expected on {dateLabel(household.payday.date)}:{' '}
            {exactMoney(household.payday.amountCents)}. It has not been received and is not included
            in today’s available cash.
          </Text>
          <TextLink href={routes.income}>Review income</TextLink>
        </Card>
      )}
    </Screen>
  );
}
