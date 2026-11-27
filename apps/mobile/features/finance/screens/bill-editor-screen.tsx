import { useReviewReturn } from '../use-review-return';
import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { FormActions } from '@/components/ui/form-actions';
import { Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { DateField } from '@/components/ui/date-field';
import { ColorPicker } from '@/components/ui/color-picker';
import { money, dateLabel } from '@/lib/format';
import { parseMoney } from '@/lib/money-input';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { billFrequencies, billSuggestions } from '../domain/bills';
import { categoryInfo } from '../domain/categories';
import { categoryPickerOptions } from '../components/category-picker-options';
import type { Bill } from '../domain/types';
import { CategoryPicker } from '../components/category-picker';
import { SegmentedControl, TextLink } from '../components/finance-ui';

export default function BillEditorScreen() {
  const { id, detected } = useLocalSearchParams<{ id?: string; detected?: string }>();
  const { data, updateBill } = useFinance();
  const router = useRouter();
  const reviewReturn = useReviewReturn();
  const existing = data.bills?.find((item) => item.id === id);
  const suggestion = billSuggestions(data).find((item) => item.id === detected);
  const newId = useRef(
    `bill-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const [name, setName] = useState(existing?.name ?? suggestion?.name ?? '');
  const [kind, setKind] = useState<Bill['kind']>(existing?.kind ?? 'bill');
  const [frequency, setFrequency] = useState<Bill['frequency']>(
    existing?.frequency ?? suggestion?.frequency ?? 'monthly',
  );
  const [amount, setAmount] = useState(
    existing
      ? String(existing.amountCents / 100)
      : suggestion
        ? String(suggestion.amountCents / 100)
        : '',
  );
  const [date, setDate] = useState(
    existing?.nextDate ??
      (suggestion && suggestion.nextDate >= data.period.today
        ? suggestion.nextDate
        : data.period.today),
  );
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ?? suggestion?.categoryId ?? 'uncategorized',
  );
  const [color, setColor] = useState<Bill['color']>(
    existing?.color ??
      (suggestion ? categoryInfo(data, suggestion.categoryId)?.color : undefined) ??
      'purple',
  );
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  function save() {
    const amountCents = parseMoney(amount);
    if (amountCents === null) {
      setError('Enter a valid amount.');
      return;
    }
    const message = updateBill({
      type: 'save-bill',
      id: id ?? newId,
      draft: {
        name,
        kind,
        frequency,
        amountCents,
        nextDate: date,
        categoryId,
        color,
        detectedId: existing?.detectedId ?? suggestion?.id,
        matchName: existing?.matchName ?? suggestion?.name,
      },
    });
    setError(message);
    if (!message && !reviewReturn.saved('subscription', id ?? newId))
      router.replace(routes.bill(id ?? newId));
  }
  function cancel() {
    if (!reviewReturn.cancel())
      router.replace(existing ? routes.bill(existing.id) : routes.subscriptions);
  }
  function remove() {
    const message = updateBill({ type: 'delete-bill', id: id! });
    setError(message);
    setDeleting(false);
    if (!message) router.replace(routes.subscriptions);
  }
  if ((id && !existing) || (detected && !suggestion))
    return (
      <Screen title={id ? 'Bill not found' : 'Suggestion already reviewed'}>
        <TextLink href={routes.subscriptions}>Back to bills</TextLink>
      </Screen>
    );
  return (
    <Screen
      title={existing ? 'Edit bill' : suggestion ? 'Review payment' : 'New bill'}
      subtitle={existing?.name}
      onBack={reviewReturn.active ? cancel : undefined}
    >
      <Card className="w-full max-w-xl gap-6 p-6">
        <FormField label="Name" value={name} onChange={setName} placeholder="e.g. Internet" />
        <View className="gap-2">
          <Text className="text-sm font-medium">Payment type</Text>
          <SegmentedControl
            value={kind}
            onChange={setKind}
            options={[
              { value: 'bill', label: 'Bill' },
              { value: 'expense', label: 'Expected expense' },
            ]}
          />
          {kind === 'expense' && (
            <Text className="text-xs leading-5 text-muted-foreground">
              An estimate to plan for. It reserves money until you record the actual payment.
            </Text>
          )}
        </View>
        <View className="gap-2">
          <Text className="text-sm font-medium">Repeats</Text>
          <CategoryPicker
            label="Bill frequency"
            value={frequency}
            onChange={(value) => setFrequency(value as Bill['frequency'])}
            options={billFrequencies.map((item) => ({
              ...item,
              tone: 'purple',
              icon: item.value === 'once' ? 'calendar' : 'repeat',
            }))}
          />
        </View>
        <FormField
          label={kind === 'expense' ? 'Estimated amount' : 'Amount'}
          currency
          numeric
          value={amount}
          onChange={setAmount}
        />
        <DateField label="Payment date" value={date} onChange={setDate} />
        <View className="gap-2">
          <Text className="text-sm font-medium">Spending category</Text>
          <CategoryPicker
            label="Bill category"
            value={categoryId}
            onChange={setCategoryId}
            options={categoryPickerOptions(
              data,
              data.categories.filter((item) => item.id !== 'debt' && item.id !== 'savings'),
            )}
          />
        </View>
        <View className="gap-3">
          <Text className="text-sm font-medium">Color</Text>
          <ColorPicker label="Bill color" value={color} onChange={setColor} />
        </View>
        {suggestion && (
          <View className="gap-3">
            <Text className="text-sm font-medium">Recent payments</Text>
            {suggestion.payments.map((payment) => (
              <View className="flex-row justify-between gap-3" key={payment.id}>
                <Text className="text-sm text-muted-foreground">
                  {dateLabel(payment.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                </Text>
                <Text className="text-sm">{money(payment.amountCents)}</Text>
              </View>
            ))}
          </View>
        )}
        {error && (
          <Text role="alert" className="text-sm leading-5 text-destructive">
            {error}
          </Text>
        )}
        <FormActions
          onCancel={cancel}
          onSave={save}
          saveLabel={existing ? 'Save changes' : 'Add bill'}
        />
      </Card>
      {existing && (
        <Button variant="ghost" className="self-start" onPress={() => setDeleting(true)}>
          <Text className="text-destructive">Delete bill</Text>
        </Button>
      )}
      <Dialog
        visible={deleting}
        title="Delete bill?"
        description={`Remove ${existing?.name} and its upcoming payments? Recorded payments stay in your history.`}
        onClose={() => setDeleting(false)}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" onPress={() => setDeleting(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button variant="destructive" onPress={remove}>
            <Text>Delete bill</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
