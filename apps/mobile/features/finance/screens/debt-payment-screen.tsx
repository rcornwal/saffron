import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { DateField } from '@/components/ui/date-field';
import { money } from '@/lib/format';
import { parseMoney } from '@/lib/money-input';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { TextLink } from '../components/finance-ui';
export default function DebtPaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateDebt } = useFinance();
  const router = useRouter();
  const debt = data.debts.find((item) => item.id === id);
  const paymentId = useRef(
    `payment-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const [amount, setAmount] = useState(
    debt?.paymentCents ? String(Math.min(debt.paymentCents, debt.balanceCents) / 100) : '',
  );
  const [date, setDate] = useState(data.period.today);
  const [balance, setBalance] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!debt)
    return (
      <Screen title="Debt not found">
        <TextLink href={routes.debt}>Back to debt</TextLink>
      </Screen>
    );
  function save() {
    const cents = parseMoney(amount);
    const updated = balance.trim() ? parseMoney(balance) : null;
    if (cents === null || (balance.trim() && updated === null)) {
      setError('Enter a valid payment and updated balance.');
      return;
    }
    const message = updateDebt({
      type: 'record-debt-payment',
      id: paymentId,
      debtId: id,
      date,
      amountCents: cents,
      balanceAfterCents: updated,
    });
    setError(message);
    if (!message) router.replace(routes.debtDetail(id));
  }
  return (
    <Screen title="Record payment" subtitle={debt.name}>
      <Card className="w-full max-w-xl gap-6 p-6">
        <Text className="text-sm text-muted-foreground">
          Current balance: {money(debt.balanceCents, debt.balanceCents % 100 === 0)}
        </Text>
        <FormField
          label="Payment amount"
          currency
          numeric
          value={amount}
          onChange={(value) => {
            setAmount(value);
            setError(null);
          }}
        />
        <DateField
          label="Payment date"
          value={date}
          onChange={(value) => {
            setDate(value);
            setError(null);
          }}
        />
        <FormField
          label="Updated balance (optional)"
          currency
          numeric
          value={balance}
          onChange={(value) => {
            setBalance(value);
            setError(null);
          }}
          placeholder="Leave unchanged"
          hint="Use the balance shown by your lender. Leave blank to record the payment only."
        />
        {error && (
          <Text role="alert" className="text-sm text-destructive">
            {error}
          </Text>
        )}
        <View className="flex-row flex-wrap justify-end gap-3">
          <Button variant="outline" onPress={() => router.replace(routes.debtDetail(id))}>
            <Text>Cancel</Text>
          </Button>
          <Button onPress={save}>
            <Text>Record payment</Text>
          </Button>
        </View>
      </Card>
    </Screen>
  );
}
