import { Amount } from '@/components/ui/amount';
import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { money } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { categoryMembers, rootCategories, childCategories } from '../domain/categories';
import { typicalMonthlySpending } from '../domain/budgets';
import { parseMoney } from '@/lib/money-input';
import { TextLink } from '../components/finance-ui';
export default function BudgetEditorScreen() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  const { data, setBudgets } = useFinance();
  const router = useRouter();
  const [month] = useState(data.period.month);
  const selected = data.categories.find((item) => item.id === category);
  const categories = category ? categoryMembers(data, category) : data.categories;
  const roots = category ? (selected ? [selected] : []) : rootCategories(data);
  const [values, setValues] = useState(() =>
    Object.fromEntries(categories.map((item) => [item.id, String(item.budgetCents / 100)])),
  );
  const [minimumCash, setMinimumCash] = useState(String(data.cash.reserveCents / 100));
  const minimumCashCents = minimumCash.trim() ? parseMoney(minimumCash) : 0;
  const [error, setError] = useState<string | null>(null);
  const amount = (id: string) => (values[id]?.trim() ? parseMoney(values[id]!) : 0);
  const valid =
    categories.every((item) => amount(item.id) !== null) &&
    (!!category || minimumCashCents !== null);
  const total = data.categories.reduce(
    (sum, item) => sum + (item.id in values ? (amount(item.id) ?? 0) : item.budgetCents),
    0,
  );
  function spendingHint(id: string) {
    const history = typicalMonthlySpending(data, id);
    if (!history) return undefined;
    const { averageCents, months, lookbackMonths } = history;
    const coverage =
      months !== lookbackMonths
        ? `${months} of the last ${lookbackMonths} months`
        : months === 1
          ? 'last month'
          : `the last ${months} months`;
    return `You normally spend ${money(averageCents, averageCents % 100 === 0)} per month, based on ${coverage}.`;
  }

  const destination = selected ? routes.category(selected.id) : routes.budget;
  function save() {
    if (!valid) {
      setError('Enter a valid amount for each category.');
      return;
    }
    const message = setBudgets(
      Object.fromEntries(categories.map((item) => [item.id, amount(item.id)!])),
      month,
      category ? undefined : minimumCashCents!,
    );
    setError(message);
    if (!message) router.replace(destination);
  }
  if (category && !selected)
    return (
      <Screen title="Category not found">
        <TextLink href={routes.editBudget()}>Edit full budget</TextLink>
      </Screen>
    );
  return (
    <Screen
      title={selected ? `${selected.name} budget` : 'Edit budget'}
      subtitle={data.period.label}
    >
      <Card className="w-full max-w-xl gap-3 p-6">
        <Text className="text-sm text-muted-foreground">
          {selected ? 'Household monthly budget' : 'Total monthly budget'}
        </Text>
        <Amount accessibilityLiveRegion="polite">
          {valid ? money(total, total % 100 === 0) : '—'}
        </Amount>
        <Text className="text-sm leading-6 text-muted-foreground">
          Set a monthly amount for each category. Your total budget is their sum.
        </Text>
      </Card>
      {!category && (
        <Card className="w-full max-w-xl p-6">
          <FormField
            label="Minimum cash to keep"
            currency
            numeric
            value={minimumCash}
            onChange={(value) => {
              setMinimumCash(value);
              setError(null);
            }}
            hint="Keep a cushion for unexpected expenses. This lowers safe to spend while leaving the money in your spending account, separate from savings."
          />
        </Card>
      )}
      {roots.map((root) => {
        const children = childCategories(data, root.id);
        const groupTotal = categoryMembers(data, root.id).reduce(
          (sum, item) => sum + (amount(item.id) ?? 0),
          0,
        );
        return (
          <Section
            key={root.id}
            title={data.categories.find((item) => item.id === root.parentId)?.name ?? root.name}
            className="w-full max-w-xl"
          >
            <Card className="gap-5 p-6">
              <FormField
                label={children.length ? root.name : `${root.name} monthly budget`}
                value={values[root.id] ?? ''}
                hint={spendingHint(root.id)}
                currency
                numeric
                onChange={(value) => {
                  setValues((current) => ({ ...current, [root.id]: value }));
                  setError(null);
                }}
              />
            </Card>
            {children.map((child) => (
              <Card key={child.id} className="p-6">
                <FormField
                  label={`${child.name} monthly budget`}
                  value={values[child.id] ?? ''}
                  hint={spendingHint(child.id)}
                  currency
                  numeric
                  onChange={(value) => {
                    setValues((current) => ({ ...current, [child.id]: value }));
                    setError(null);
                  }}
                />
              </Card>
            ))}
            {children.length > 0 && (
              <Text className="px-1 text-sm font-medium">
                {root.name} total: {money(groupTotal, groupTotal % 100 === 0)}
              </Text>
            )}
          </Section>
        );
      })}
      {roots.length === 0 && <TextLink href={routes.newCategory()}>Create a category</TextLink>}
      {error && (
        <Text role="alert" className="text-sm text-destructive">
          {error}
        </Text>
      )}
      <View className="w-full max-w-xl flex-row justify-end gap-3">
        <Button variant="outline" className="min-h-12" onPress={() => router.replace(destination)}>
          <Text>Cancel</Text>
        </Button>
        <Button className="min-h-12" disabled={!valid || !categories.length} onPress={save}>
          <Text>Save budget</Text>
        </Button>
      </View>
    </Screen>
  );
}
