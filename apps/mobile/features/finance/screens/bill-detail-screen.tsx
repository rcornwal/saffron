import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Amount } from '@/components/ui/amount';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { billEvents, billFrequencies, billPaymentTransactions } from '../domain/bills';
import { categoryLabel } from '../domain/categories';
import { Divider, TextLink, ToneIcon } from '../components/finance-ui';

export default function BillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateBill } = useFinance();
  const bill = data.bills?.find((item) => item.id === id);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!bill)
    return (
      <Screen title="Bill not found">
        <TextLink href={routes.subscriptions}>Back to bills</TextLink>
      </Screen>
    );
  const upcoming = billEvents(data).filter((event) => event.billId === id);
  const next = upcoming[0];
  const seen = new Set<string>();
  const history = billPaymentTransactions(data)
    .filter((item) => {
      if (seen.has(item.id) || item.status !== 'posted' || item.date > data.period.today)
        return false;
      seen.add(item.id);
      return (
        item.billId === id ||
        (!item.billId &&
          item.name.trim().toLowerCase() === (bill.matchName || bill.name).trim().toLowerCase() &&
          item.amountCents === bill.amountCents)
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  function pay() {
    if (!next) return;
    const message = updateBill({
      type: 'pay-bill',
      id,
      transactionId: `bill-payment-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      dueDate: next.date,
    });
    setError(message);
    setConfirming(false);
  }
  return (
    <Screen
      title={bill.name}
      subtitle={
        bill.kind === 'expense'
          ? 'Expected expense'
          : billFrequencies.find((item) => item.value === bill.frequency)?.label
      }
      action={<TextLink href={routes.editBill(id)}>Edit</TextLink>}
    >
      <Card className="gap-4 p-6">
        <View className="flex-row items-center gap-3">
          <ToneIcon icon={bill.frequency === 'once' ? 'receipt' : 'repeat'} tone={bill.color} />
          <Text className="flex-1 text-sm text-muted-foreground">
            {categoryLabel(data, bill.categoryId)}
          </Text>
        </View>
        <Amount>{money(bill.amountCents)}</Amount>
        <Text className="text-sm text-muted-foreground">
          {next
            ? `${next.date < data.period.today ? 'Overdue since' : 'Next payment'} ${dateLabel(next.date)}`
            : 'Paid'}
        </Text>
        {next && (
          <Button className="self-start" onPress={() => setConfirming(true)}>
            <Text>Mark paid</Text>
          </Button>
        )}
        {error && (
          <Text role="alert" className="text-sm text-destructive">
            {error}
          </Text>
        )}
      </Card>
      {upcoming.length > 0 && (
        <Section title="Upcoming payments">
          <Card>
            {upcoming.slice(0, 6).map((event, index) => (
              <View key={event.id}>
                {index > 0 && <Divider />}
                <View className="flex-row justify-between gap-4 px-5 py-4">
                  <Text className="text-sm">
                    {dateLabel(event.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  <Text className="text-sm font-medium tabular-nums">
                    {money(event.amountCents)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
      <Section title="Payment history">
        <Card>
          {history.length ? (
            history.map((payment, index) => (
              <View key={payment.id}>
                {index > 0 && <Divider />}
                <View className="flex-row justify-between gap-4 px-5 py-4">
                  <Text className="text-sm">
                    {dateLabel(payment.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  <Text className="text-sm font-medium tabular-nums">
                    {money(payment.amountCents)}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text className="p-5 text-sm text-muted-foreground">No payments recorded yet.</Text>
          )}
        </Card>
      </Section>
      <TextLink href={routes.subscriptions}>All subscriptions & bills</TextLink>
      <Dialog
        visible={confirming}
        title="Record payment?"
        description={`Record ${money(bill.amountCents)} paid today for ${bill.name}? This adds the expense to your activity and reduces your available cash.`}
        onClose={() => setConfirming(false)}
      >
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" onPress={() => setConfirming(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button onPress={pay}>
            <Text>Record payment</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
