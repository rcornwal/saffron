import { Collapse } from '@/components/ui/collapse';
import { MotionPressable } from '@/components/ui/motion-pressable';
import { DisclosureChevron } from '@/components/ui/disclosure-chevron';
import { useState } from 'react';
import { View } from 'react-native';
import { Section } from '@/components/layout/screen';
import { Amount } from '@/components/ui/amount';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import {
  billEvents,
  billMonthlyCents,
  billSuggestions,
  billFrequencies,
  billsByCategory,
  billPaymentProgress,
} from '../domain/bills';
import type { Bill, Tone } from '../domain/types';
import {
  Divider,
  ToneIcon,
  TextLink,
  RowLink,
  Chevron,
  ProgressBar,
} from '../components/finance-ui';
import { categoryLabel } from '../domain/categories';

function PaymentProgress({
  paidCents,
  remainingCents,
  totalCents,
  tone = 'purple',
}: {
  paidCents: number;
  remainingCents: number;
  totalCents: number;
  tone?: Tone;
}) {
  if (!totalCents)
    return <Text className="text-xs text-muted-foreground">No bills due this month.</Text>;
  return (
    <View className="gap-3">
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="This month’s bill payments"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((paidCents / totalCents) * 100)}
        aria-valuetext={`${money(paidCents)} paid, ${money(remainingCents)} left this month`}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round((paidCents / totalCents) * 100),
          text: `${money(paidCents)} paid, ${money(remainingCents)} left this month`,
        }}
      >
        <ProgressBar value={paidCents / totalCents} tone={tone} />
      </View>
      <View className="flex-row flex-wrap justify-between gap-2">
        <Text className="text-xs text-muted-foreground">{money(paidCents)} paid</Text>
        <Text className="text-xs tabular-nums">
          {money(remainingCents)} left this month
        </Text>
      </View>
    </View>
  );
}

function BillRow({ bill }: { bill: Bill }) {
  const { data } = useFinance();
  const next = billEvents(data).find((event) => event.billId === bill.id);
  return (
    <RowLink href={routes.bill(bill.id)}>
      <ToneIcon icon={bill.frequency === 'once' ? 'receipt' : 'repeat'} tone={bill.color} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-sm font-medium">{bill.name}</Text>
        <Text className="text-xs text-muted-foreground">
          {next
            ? `${next.date < data.period.today ? 'Overdue' : bill.kind === 'expense' ? 'Estimated' : 'Due'} ${dateLabel(next.date)}`
            : 'Paid'}{' '}
          · {categoryLabel(data, bill.categoryId)}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-sm font-medium tabular-nums">{money(bill.amountCents)}</Text>
        <Text className="text-xs text-muted-foreground">
          {
            {
              once: 'One-time',
              weekly: 'Weekly',
              fortnightly: '2 weeks',
              monthly: 'Monthly',
              yearly: 'Yearly',
            }[bill.frequency]
          }
        </Text>
      </View>
      <Chevron />
    </RowLink>
  );
}
export function SubscriptionsContent() {
  const { data, updateBill } = useFinance();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(() => new Set());
  function toggleCategory(id: string) {
    setExpandedCategories((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const bills = data.bills ?? [];
  const events = billEvents(data);
  const suggestions = billSuggestions(data);
  const monthlyCents = bills.reduce((total, bill) => total + billMonthlyCents(bill), 0);
  const progress = billPaymentProgress(data);
  const sorted = [...bills].sort((a, b) =>
    (events.find((event) => event.billId === a.id)?.date ?? '9999').localeCompare(
      events.find((event) => event.billId === b.id)?.date ?? '9999',
    ),
  );
  const groups = billsByCategory({ ...data, bills: sorted });
  return (
    <>
      <Card className="gap-3 p-6">
        <Text className="text-sm text-muted-foreground">Monthly recurring</Text>
        <Amount>{money(monthlyCents)}</Amount>
        <View className="mt-2 border-t border-border/50 pt-4">
          <PaymentProgress {...progress} />
        </View>
      </Card>
      <Section title="Your bills" action={<TextLink href={routes.newBill}>Add bill</TextLink>}>
        {groups.length > 0 ? (
          groups.map((group) => (
            <Card key={group.category.id}>
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel={group.category.name}
                accessibilityState={{ expanded: expandedCategories.has(group.category.id) }}
                aria-expanded={expandedCategories.has(group.category.id)}
                onPress={() => toggleCategory(group.category.id)}
                className="gap-3 rounded-xl px-5 py-5 active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
              >
                <View className="flex-row items-start justify-between gap-3">
                  <Text variant="h3" className="min-w-0 flex-1 text-sm font-semibold">
                    {group.category.name}
                  </Text>
                  <View className="items-end gap-1">
                    <Text className="text-sm font-semibold tabular-nums">
                      {money(group.monthlyCents)}/mo
                    </Text>
                  </View>
                  <DisclosureChevron expanded={expandedCategories.has(group.category.id)} />
                </View>
                <View className="pr-7">
                  <PaymentProgress {...group} tone={group.category.color} />
                </View>
              </MotionPressable>
              <Collapse expanded={expandedCategories.has(group.category.id)}>
                {group.bills.map((bill) => (
                  <View key={bill.id}>
                    <Divider />
                    <BillRow bill={bill} />
                  </View>
                ))}
              </Collapse>
            </Card>
          ))
        ) : (
          <Card>
            <Text className="p-5 text-sm text-muted-foreground">No bills added yet.</Text>
          </Card>
        )}
        <Text className="px-1 text-xs leading-5 text-muted-foreground">
          Weekly and yearly bills are averaged into the monthly total. One-time expenses are
          separate.
        </Text>
      </Section>
      {suggestions.length > 0 && (
        <Section title="Found in your history">
          <Text className="px-1 text-sm leading-6 text-muted-foreground">
            Review these recurring payments before adding them to your plan.
          </Text>
          <Card>
            {suggestions.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <View className="gap-3 px-5 py-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="min-w-0 flex-1 gap-1">
                      <Text className="text-sm font-medium">{item.name}</Text>
                      <Text className="text-xs text-muted-foreground">
                        {
                          billFrequencies.find((frequency) => frequency.value === item.frequency)
                            ?.label
                        }{' '}
                        · Expected {dateLabel(item.nextDate)}
                      </Text>
                    </View>
                    <Text className="text-sm font-medium tabular-nums">
                      {money(item.amountCents)}
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-end gap-4">
                    <Button
                      variant="ghost"
                      accessibilityLabel={`Dismiss ${item.name}`}
                      onPress={() => updateBill({ type: 'dismiss-subscription', id: item.id })}
                    >
                      <Text>Dismiss</Text>
                    </Button>
                    <TextLink href={routes.reviewBill(item.id)}>Review</TextLink>
                  </View>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
      {!!data.dismissedSubscriptions?.length && (
        <Button
          variant="ghost"
          className="self-start"
          onPress={() => updateBill({ type: 'restore-subscriptions' })}
        >
          <Text>Show dismissed suggestions</Text>
        </Button>
      )}
    </>
  );
}
