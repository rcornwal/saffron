import { useState } from 'react';
import { View } from 'react-native';
import { Amount } from '@/components/ui/amount';
import { Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { debtSummary, type DebtScope } from '../domain/debts';
import { CategoryPicker } from '../components/category-picker';
import { DebtRow, PaidOffBadge } from '../components/debt-ui';
import { Divider, ProgressBar, Stat, TextLink, InfoNote } from '../components/finance-ui';
export function DebtContent() {
  const { data } = useFinance();
  const [scope, setScope] = useState<DebtScope>('short');
  const summary = debtSummary(data, scope);
  const debts = [...data.debts].sort(
    (a, b) =>
      Number(a.balanceCents === 0) - Number(b.balanceCents === 0) || a.priority - b.priority,
  );
  return (
    <>
      <Card className="gap-5 p-6">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-sm text-muted-foreground">Remaining balance</Text>
          <CategoryPicker
            label="Debt group"
            value={scope}
            onChange={(value) => setScope(value as DebtScope)}
            options={[
              { value: 'short', label: 'Short-term', icon: 'credit-card', tone: 'purple' },
              { value: 'long', label: 'Long-term', icon: 'house', tone: 'blue' },
              { value: 'all', label: 'All debt', icon: 'budget', tone: 'purple' },
            ]}
          />
        </View>
        <Amount>{money(summary.balanceCents, summary.balanceCents % 100 === 0)}</Amount>
        <ProgressBar value={summary.ratio} />
        <View className="flex-row gap-6">
          <Stat label="Paid down" amount={summary.paidCents} />
          <Stat label="Monthly payments" amount={summary.paymentCents} />
        </View>
        {summary.debts.length > 0 && summary.balanceCents === 0 ? (
          <PaidOffBadge />
        ) : (
          summary.debts.length > 0 && (
            <Text className="text-xs text-muted-foreground">
              {Math.round(summary.ratio * 100)}% paid off
            </Text>
          )
        )}
      </Card>
      <Section title="Your debts" action={<TextLink href={routes.newDebt}>Add debt</TextLink>}>
        {debts.length === 0 ? (
          <Card className="gap-2 p-5">
            <Text className="text-sm text-muted-foreground">No debts added yet.</Text>
            <TextLink href={routes.newDebt}>Add a debt</TextLink>
          </Card>
        ) : (
          (['short', 'long'] as const).map((term) => {
            const group = debts.filter((debt) => debt.term === term);
            return group.length > 0 ? (
              <View key={term} className="gap-2">
                <Text variant="h3" className="px-1 text-sm font-medium text-muted-foreground">
                  {term === 'short' ? 'Short-term' : 'Long-term'}
                </Text>
                <Card>
                  {group.map((debt, index) => (
                    <View key={debt.id}>
                      {index > 0 && <Divider />}
                      <DebtRow debt={debt} />
                    </View>
                  ))}
                </Card>
              </View>
            ) : null;
          })
        )}
      </Section>
      <TextLink href={routes.debtPayments}>Payment history</TextLink>
      <InfoNote>
        Payoff estimates assume the same monthly payment and interest rate, with no new borrowing.
      </InfoNote>
    </>
  );
}
