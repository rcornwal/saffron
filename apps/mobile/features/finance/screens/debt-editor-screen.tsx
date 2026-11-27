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
import { parseMoney } from '@/lib/money-input';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import type { Debt } from '../domain/types';
import { SegmentedControl, TextLink } from '../components/finance-ui';
export default function DebtEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, updateDebt } = useFinance();
  const router = useRouter();
  const reviewReturn = useReviewReturn();
  const existing = data.debts.find((debt) => debt.id === id);
  const newId = useRef(
    `debt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const [name, setName] = useState(existing?.name ?? '');
  const [term, setTerm] = useState<Debt['term']>(existing?.term ?? 'short');
  const [starting, setStarting] = useState(existing ? String(existing.startingCents / 100) : '');
  const [balance, setBalance] = useState(existing ? String(existing.balanceCents / 100) : '');
  const balanceEdited = useRef(!!existing);
  const [payment, setPayment] = useState(existing ? String(existing.paymentCents / 100) : '');
  const [apr, setApr] = useState(String(existing?.apr ?? 0));
  const [color, setColor] = useState<Debt['color']>(existing?.color ?? 'purple');
  const [date, setDate] = useState(existing?.nextPaymentDate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  function save() {
    const startingCents = parseMoney(starting);
    const balanceCents = parseMoney(balance);
    const paymentCents = payment.trim() ? parseMoney(payment) : 0;
    const rate = apr.trim() ? parseMoney(apr) : 0;
    if (startingCents === null || balanceCents === null || paymentCents === null || rate === null) {
      setError('Enter valid balances, payment and interest amounts.');
      return;
    }
    const message = updateDebt({
      type: 'save-debt',
      id: id ?? newId,
      draft: {
        name,
        term,
        startingCents,
        balanceCents,
        paymentCents,
        apr: rate / 100,
        color,
        nextPaymentDate: date || null,
      },
    });
    setError(message);
    if (!message && !reviewReturn.saved('debt', id ?? newId))
      router.replace(routes.debtDetail(id ?? newId));
  }
  function cancel() {
    if (!reviewReturn.cancel())
      router.replace(existing ? routes.debtDetail(existing.id) : routes.debt);
  }
  function remove() {
    const message = updateDebt({ type: 'delete-debt', id: id! });
    setError(message);
    setDeleting(false);
    if (!message) router.replace(routes.debt);
  }
  if (id && !existing)
    return (
      <Screen title="Debt not found">
        <TextLink href={routes.debt}>Back to debt</TextLink>
      </Screen>
    );
  return (
    <Screen
      title={existing ? 'Edit debt' : 'New debt'}
      subtitle={existing?.name}
      onBack={reviewReturn.active ? cancel : undefined}
    >
      <Card className="w-full max-w-xl gap-6 p-6">
        <FormField
          label="Debt name"
          value={name}
          onChange={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder="e.g. Everyday card"
        />
        <View className="gap-2">
          <Text className="text-sm font-medium">Debt group</Text>
          <SegmentedControl
            value={term}
            onChange={setTerm}
            options={[
              { value: 'short', label: 'Short-term' },
              { value: 'long', label: 'Long-term' },
            ]}
          />
        </View>
        <FormField
          label="Starting balance"
          currency
          numeric
          value={starting}
          onChange={(value) => {
            setStarting(value);
            if (!balanceEdited.current) setBalance(value);
            setError(null);
          }}
        />
        <FormField
          label="Current balance"
          currency
          numeric
          value={balance}
          onChange={(value) => {
            setBalance(value);
            balanceEdited.current = true;
            setError(null);
          }}
        />
        <FormField
          label="Monthly payment"
          currency
          numeric
          value={payment}
          onChange={(value) => {
            setPayment(value);
            setError(null);
          }}
          placeholder="Not set"
        />
        <FormField
          label="Interest rate (APR %)"
          numeric
          value={apr}
          onChange={(value) => {
            if (/^\d*(?:\.\d{0,2})?$/.test(value)) setApr(value);
            setError(null);
          }}
        />
        <DateField
          label="Next payment date (optional)"
          value={date}
          onChange={(value) => {
            setDate(value);
            setError(null);
          }}
        />
        <View className="gap-3">
          <Text className="text-sm font-medium">Color</Text>
          <ColorPicker label="Debt color" value={color} onChange={setColor} />
        </View>
        {error && (
          <Text role="alert" className="text-sm leading-5 text-destructive">
            {error}
          </Text>
        )}
        <FormActions
          onCancel={cancel}
          onSave={save}
          saveLabel={existing ? 'Save changes' : 'Add debt'}
        />
      </Card>
      {existing && (
        <Button variant="ghost" className="self-start" onPress={() => setDeleting(true)}>
          <Text className="text-destructive">Delete debt</Text>
        </Button>
      )}
      <Dialog
        visible={deleting}
        title="Delete debt?"
        description={`Remove ${existing?.name} and its upcoming payments? Recorded payments stay in your history.`}
        onClose={() => setDeleting(false)}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" onPress={() => setDeleting(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button variant="destructive" onPress={remove}>
            <Text>Delete debt</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
