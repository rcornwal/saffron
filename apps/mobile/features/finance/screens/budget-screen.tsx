import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { SpendabilityCard } from '../components/spendability-card';
import { CategoryPaceBadge } from '../components/category-pace-badge';
import { rootCategories } from '../domain/categories';
import { budgetSummary, categorySummary, monthProgress } from '../domain/selectors';
import {
  RowLink,
  ProgressBar,
  Divider,
  TextLink,
  ToneIcon,
  Chevron,
  Stat,
  EventRow,
} from '../components/finance-ui';

export default function BudgetScreen() {
  const { data } = useFinance();
  const summary = budgetSummary(data);
  const upcoming = [...data.events].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  return (
    <Screen
      title="Budget"
      subtitle={data.period.label}
      action={
        data.pendingReview?.length ? (
          <TextLink href={routes.review}>{`${data.pendingReview.length} to review`}</TextLink>
        ) : undefined
      }
    >
      <View className="gap-5 md:flex-row">
        <SpendabilityCard />
        <Section
          title="Your budget"
          action={<TextLink href={routes.editBudget()}>Edit budget</TextLink>}
          className="md:flex-1"
        >
          <Card className="gap-5 p-6">
            <View className="flex-row gap-6">
              <Stat label="Left in your budget" amount={summary.remainingCents} />
              <View className="w-px bg-border/60" />
              <Stat label="Spent so far" amount={summary.spentCents} />
            </View>
            <ProgressBar value={summary.spentCents / summary.plannedCents} />
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">
                {money(summary.plannedCents, true)} monthly plan
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-3 border-t border-border/50 pt-4">
              <Text className="flex-1 text-xs text-muted-foreground">Minimum cash to keep</Text>
              <Text className="text-sm font-medium tabular-nums">
                {money(data.cash.reserveCents, data.cash.reserveCents % 100 === 0)}
              </Text>
            </View>
          </Card>
        </Section>
      </View>
      <Section
        title="Your categories"
        action={<TextLink href={routes.categories}>Manage</TextLink>}
      >
        <Card>
          {rootCategories(data).map((category, index) => {
            const item = categorySummary(data, category.id)!;
            const over = item.remainingCents < 0;
            return (
              <View key={category.id}>
                {index > 0 && <Divider />}
                <RowLink href={routes.category(item.id)} className="py-5">
                  <ToneIcon icon={item.icon} tone={item.color} />
                  <View className="flex-1 gap-4">
                    <View className="flex-row justify-between gap-2">
                      <Text className="min-w-0 flex-1 text-sm font-medium">{item.name}</Text>
                      <CategoryPaceBadge id={item.id} />
                    </View>
                    <View className="flex-row items-center gap-3">
                      <View className="flex-1">
                        <ProgressBar
                          value={item.spentCents / item.budgetCents}
                          tone={item.color}
                          marker={
                            item.isFlexible && item.budgetCents > 0
                              ? monthProgress(data)
                              : undefined
                          }
                        />
                      </View>
                      <Chevron />
                    </View>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="text-xs text-muted-foreground">
                        {money(item.spentCents, true)}
                        {item.budgetCents ? ` of ${money(item.budgetCents, true)}` : ' spent'}
                      </Text>
                      <Text className="text-xs text-muted-foreground">
                        {item.budgetCents
                          ? `${money(Math.abs(item.remainingCents), true)} ${over ? 'over' : 'left'}`
                          : 'No budget set'}
                      </Text>
                    </View>
                  </View>
                </RowLink>
              </View>
            );
          })}
        </Card>
      </Section>
      <Section title="Coming up" action={<TextLink href={routes.spending}>View spending</TextLink>}>
        <Card>
          {upcoming.map((event, index) => (
            <View key={event.id}>
              {index > 0 && <Divider />}
              <EventRow item={event} />
            </View>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
