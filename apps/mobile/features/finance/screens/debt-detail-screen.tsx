import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Amount } from '@/components/ui/amount';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { debtProgress, debtPaymentStatus, debtPayoffLabel } from '../domain/debts';
import { DebtPaymentList, DebtPaymentWarning, PaidOffBadge } from '../components/debt-ui';
import { ProgressBar, Divider, InfoNote, TextLink, EventRow } from '../components/finance-ui';
export default function DebtDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateDebt } = useFinance();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debt = data.debts.find((item) => item.id === id);
  if (!debt)
    return (
      <Screen title="Debt not found">
        <TextLink href={routes.debt}>Back to debt</TextLink>
      </Screen>
    );
  const progress = debtProgress(debt);
  const status = debtPaymentStatus(data, debt);
  const paidOff = debt.balanceCents === 0;
  const next = data.events
    .filter((event) => event.debtId === id && event.date >= data.period.today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const rows = [
    ['Debt group', debt.term === 'short' ? 'Short-term' : 'Long-term'],
    ['Starting balance', money(debt.startingCents, debt.startingCents % 100 === 0)],
    [
      'Monthly payment',
      paidOff ? 'Paid off' : money(debt.paymentCents, debt.paymentCents % 100 === 0),
    ],
    ['Interest rate', `${debt.apr}% APR`],
    ['Payoff estimate', debtPayoffLabel(debt)],
    [
      'Last payment',
      status.last
        ? dateLabel(status.last.date, { month: 'short', day: 'numeric', year: 'numeric' })
        : 'None recorded',
    ],
  ];
  function markPaid() {
    const message = updateDebt({ type: 'pay-off-debt', id });
    setError(message);
    setConfirm(false);
  }
  return (
    <Screen
      title={debt.name}
      subtitle={debt.term === 'short' ? 'Short-term' : 'Long-term'}
      action={<TextLink href={routes.editDebt(id)}>Edit</TextLink>}
    >
      <Card className="gap-4 p-6">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-sm text-muted-foreground">Remaining balance</Text>
          {paidOff && <PaidOffBadge />}
        </View>
        <Amount>{money(debt.balanceCents, debt.balanceCents % 100 === 0)}</Amount>
        <ProgressBar value={progress.ratio} tone={debt.color} />
        <Text className="text-xs text-muted-foreground">
          {progress.percent}% paid off · {money(progress.paidCents, progress.paidCents % 100 === 0)}{' '}
          paid down
        </Text>
        {debt.balanceCents > debt.startingCents && (
          <Text className="text-xs text-muted-foreground">
            The balance is above the starting amount.
          </Text>
        )}
        <DebtPaymentWarning debt={debt} />
      </Card>
      {!paidOff && (
        <View className="flex-row flex-wrap gap-3">
          <Button onPress={() => router.push(routes.recordDebtPayment(id))}>
            <Text>Record payment</Text>
          </Button>
          <Button variant="outline" onPress={() => setConfirm(true)}>
            <Text>Mark paid off</Text>
          </Button>
        </View>
      )}
      {error && (
        <Text role="alert" className="text-sm text-destructive">
          {error}
        </Text>
      )}
      <Section title="Payoff plan">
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
      </Section>
      {!paidOff && (
        <Section title="Next payment">
          {next ? (
            <Card>
              <EventRow item={next} />
            </Card>
          ) : (
            <TextLink href={routes.editDebt(id)}>Set a payment date</TextLink>
          )}
        </Section>
      )}
      <Section title="Payments">
        <DebtPaymentList payments={status.payments} />
      </Section>
      <InfoNote>
        Estimates assume monthly interest, the same payment each month, and no new charges.
      </InfoNote>
      <Dialog
        visible={confirm}
        title="Mark as paid off?"
        description="Set the remaining balance to $0 and remove upcoming payments? This updates your debt record."
        onClose={() => setConfirm(false)}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" onPress={() => setConfirm(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button onPress={markPaid}>
            <Text>Mark paid off</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
