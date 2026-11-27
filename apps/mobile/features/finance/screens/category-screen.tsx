import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { categorySummary, monthProgress } from '../domain/selectors';
import { UNCATEGORIZED_ID, categoryInfo } from '../domain/categories';
import {
  Stat,
  ProgressBar,
  TransactionRow,
  Divider,
  EventRow,
  TextLink,
} from '../components/finance-ui';
import { CategoryPaceBadge } from '../components/category-pace-badge';
import { CategoryListRow } from '../components/category-list-row';
import { routes } from '@/lib/navigation/routes';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useFinance();
  const item = categorySummary(data, id);
  if (!item)
    return (
      <Screen title="Category not found">
        <TextLink href={routes.categories}>Back to categories</TextLink>
      </Screen>
    );
  const parent = item.parentId ? categoryInfo(data, item.parentId) : null;
  return (
    <Screen
      title={item.name}
      subtitle={`${parent ? `${parent.name} · ` : ''}${data.period.label}`}
      action={
        id !== UNCATEGORIZED_ID ? (
          <TextLink href={routes.editCategory(id)}>Edit</TextLink>
        ) : undefined
      }
    >
      {parent && (
        <TextLink
          href={routes.category(parent.id)}
        >{`View all ${parent.name.toLowerCase()}`}</TextLink>
      )}
      <Card className="gap-5 p-6">
        <View className="flex-row gap-6">
          <Stat label="Spent so far" amount={item.spentCents} />
          {item.budgetCents > 0 ? (
            <Stat
              label={item.remainingCents < 0 ? 'Over plan' : 'Left in this category'}
              amount={Math.abs(item.remainingCents)}
            />
          ) : (
            <View className="flex-1 gap-1">
              <Text className="text-xs text-muted-foreground">Monthly plan</Text>
              <Text className="text-base font-medium">No budget set</Text>
            </View>
          )}
        </View>
        {item.budgetCents > 0 && (
          <>
            <ProgressBar
              value={item.spentCents / item.budgetCents}
              tone={item.color}
              marker={item.isFlexible ? monthProgress(data) : undefined}
            />
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="text-xs text-muted-foreground">
                Monthly plan · {money(item.budgetCents, true)}
              </Text>
              <CategoryPaceBadge id={item.id} />
            </View>
          </>
        )}
        <TextLink href={routes.editBudget(id)}>
          {item.budgetCents > 0 ? 'Edit budget' : 'Set budget'}
        </TextLink>
      </Card>
      {!item.parentId && (
        <Section
          title="Subcategories"
          action={<TextLink href={routes.newCategory(id)}>Add subcategory</TextLink>}
        >
          {item.children.length > 0 ? (
            <Card>
              {item.children.map((child, index) => (
                <View key={child.id}>
                  {index > 0 && <Divider />}
                  <CategoryListRow id={child.id} showSpent />
                </View>
              ))}
            </Card>
          ) : (
            <Text className="px-1 text-sm text-muted-foreground">No subcategories yet.</Text>
          )}
        </Section>
      )}
      <Section title={item.children.length ? 'All activity' : 'Activity'}>
        <Card>
          {item.transactions.length ? (
            [...item.transactions].reverse().map((transaction, index) => (
              <View key={transaction.id}>
                {index > 0 && <Divider />}
                <TransactionRow item={transaction} showDate />
              </View>
            ))
          ) : (
            <Text className="p-5 text-sm text-muted-foreground">
              No spending recorded in this category.
            </Text>
          )}
        </Card>
      </Section>
      {item.upcoming.length > 0 && (
        <Section title="Still to come">
          <Card>
            {item.upcoming.map((event, index) => (
              <View key={event.id}>
                {index > 0 && <Divider />}
                <EventRow item={event} />
              </View>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
