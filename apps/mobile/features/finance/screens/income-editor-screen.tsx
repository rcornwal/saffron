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
import { money, dateLabel } from '@/lib/format';
import { parseMoney } from '@/lib/money-input';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import type { IncomeFrequency, IncomeSource } from '../domain/types';
import {
  bestIncomeDepositMatch,
  incomeDepositDescriptions,
  incomeEstimate,
  incomeFrequencies,
} from '../domain/income';
import { CategoryPicker } from '../components/category-picker';
import { SegmentedControl, TextLink } from '../components/finance-ui';
export default function IncomeEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, updateIncome } = useFinance();
  const router = useRouter();
  const reviewReturn = useReviewReturn();
  const existing = data.incomeSources?.find((source) => source.id === id);
  const newId = useRef(
    `income-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const [name, setName] = useState(existing?.name ?? '');
  const [frequency, setFrequency] = useState<IncomeFrequency>(existing?.frequency ?? 'once');
  const [date, setDate] = useState(existing?.nextDate ?? data.period.today);
  const [amount, setAmount] = useState(
    existing?.amountCents !== null && existing?.amountCents !== undefined
      ? String(existing.amountCents / 100)
      : '',
  );
  const [matchText, setMatchText] = useState(
    () => existing?.matchText || bestIncomeDepositMatch(data, existing?.name ?? '', id) || '',
  );
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const parsed = amount.trim() ? parseMoney(amount) : null;
  const draft: IncomeSource = {
    id: id ?? newId,
    name,
    frequency,
    nextDate: date,
    amountCents: parsed,
    matchText,
  };
  const estimate = frequency !== 'once' && !amount.trim() ? incomeEstimate(data, draft) : null;
  const depositNames = incomeDepositDescriptions(data, id);
  function save() {
    if (amount.trim() && parsed === null) {
      setError('Enter a valid amount, or leave it blank.');
      return;
    }
    const message = updateIncome({ type: 'save-income-source', id: draft.id, draft });
    setError(message);
    if (!message && !reviewReturn.saved('income', draft.id)) router.replace(routes.income);
  }
  function cancel() {
    if (!reviewReturn.cancel()) router.replace(routes.income);
  }
  function remove() {
    const message = updateIncome({ type: 'delete-income-source', id: id! });
    setError(message);
    setDeleting(false);
    if (!message) router.replace(routes.income);
  }
  if (id && !existing)
    return (
      <Screen title="Income source not found">
        <TextLink href={routes.income}>Back to income</TextLink>
      </Screen>
    );
  return (
    <Screen
      title={existing ? 'Edit income source' : 'New income source'}
      subtitle={existing?.name}
      onBack={reviewReturn.active ? cancel : undefined}
    >
      <Card className="w-full max-w-xl gap-6 p-6">
        <FormField
          label="Source name"
          value={name}
          onChange={(value) => {
            setName(value);
            setMatchText(bestIncomeDepositMatch(data, value, id) ?? '');
            setError(null);
          }}
          placeholder="e.g. Salary or contract work"
        />
        <SegmentedControl
          value={frequency === 'once' ? 'once' : 'repeat'}
          options={[
            { value: 'once', label: 'One-time' },
            { value: 'repeat', label: 'Repeating' },
          ]}
          onChange={(value) => {
            setFrequency(value === 'once' ? 'once' : 'monthly');
            setError(null);
          }}
        />
        {frequency !== 'once' && (
          <View className="gap-2">
            <Text className="text-sm font-medium">Repeats</Text>
            <CategoryPicker
              label="Income frequency"
              value={frequency}
              onChange={(value) => setFrequency(value as IncomeFrequency)}
              options={incomeFrequencies
                .filter((option) => option.value !== 'once')
                .map((option) => ({ ...option, icon: 'calendar', tone: 'purple' }))}
            />
          </View>
        )}
        <DateField
          label={frequency === 'once' ? 'Expected date' : 'Next payment date'}
          value={date}
          onChange={(value) => {
            setDate(value);
            setError(null);
          }}
        />
        <FormField
          label="Expected amount (optional)"
          value={amount}
          onChange={(value) => {
            setAmount(value);
            setError(null);
          }}
          currency
          numeric
          placeholder="Not set"
          hint={
            frequency === 'once'
              ? 'Leave blank if you don’t know the amount yet.'
              : 'Leave blank to estimate variable income from past deposits.'
          }
        />
        {frequency !== 'once' && !amount.trim() && (
          <View className="gap-3">
            <Text className="text-sm font-medium">Match past deposits</Text>
            <CategoryPicker
              label="Deposit description"
              value={matchText}
              onChange={setMatchText}
              placeholder={depositNames.length ? 'Choose a deposit' : 'No past deposits'}
              disabled={!depositNames.length}
              options={depositNames.map((value) => ({
                value,
                label: value,
                icon: 'income',
                tone: 'green' as const,
              }))}
            />
            {estimate ? (
              <>
                <Text accessibilityLiveRegion="polite" className="text-sm leading-6">
                  Estimated {money(estimate.amountCents)} per payment, based on{' '}
                  {estimate.matches.length} {estimate.matches.length === 1 ? 'deposit' : 'deposits'}{' '}
                  across {estimate.months} {estimate.months === 1 ? 'month' : 'months'} in the last
                  3 completed months.
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {money(estimate.monthlyAverageCents)} average per month
                </Text>
                <View className="gap-2">
                  {estimate.matches.slice(0, 4).map((deposit) => (
                    <View key={deposit.id} className="flex-row justify-between gap-3">
                      <Text className="text-xs text-muted-foreground">
                        {dateLabel(deposit.date)}
                      </Text>
                      <Text className="text-xs tabular-nums">{money(deposit.amountCents)}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <Text className="text-sm leading-6 text-muted-foreground">
                No matching deposits in the last 3 completed months. Choose a deposit description or
                enter an expected amount. We’ll leave the estimate blank for now.
              </Text>
            )}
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
          saveLabel={existing ? 'Save changes' : 'Add source'}
        />
      </Card>
      {existing && (
        <Button variant="ghost" className="min-h-12 self-start" onPress={() => setDeleting(true)}>
          <Text className="text-destructive">Delete source</Text>
        </Button>
      )}
      <Dialog
        visible={deleting}
        title="Delete income source?"
        description={`Remove ${name} and its upcoming payments? Deposits already received will stay in your income history.`}
        onClose={() => setDeleting(false)}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" className="min-h-12" onPress={() => setDeleting(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button variant="destructive" className="min-h-12" onPress={remove}>
            <Text>Delete source</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
