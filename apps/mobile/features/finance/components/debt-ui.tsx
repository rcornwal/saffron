import { View } from 'react-native';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import type { Debt, DebtPayment } from '../domain/types';
import { debtPaymentStatus, debtPayoffLabel, debtProgress } from '../domain/debts';
import { RowLink, ToneIcon, Chevron, ProgressBar, Divider } from './finance-ui';
export function PaidOffBadge() {
  const theme = useTheme();
  return (
    <View
      className="self-start rounded-full px-2.5 py-1"
      style={{ backgroundColor: theme.solidTones.green }}
    >
      <Text className="text-[11px] font-medium text-white">Paid off</Text>
    </View>
  );
}
export function DebtPaymentWarning({ debt }: { debt: Debt }) {
  const { data } = useFinance();
  const theme = useTheme();
  const status = debtPaymentStatus(data, debt);
  if (!status.needsAttention) return null;
  return (
    <View className="flex-row items-start gap-2">
      <Icon name="warning" size={15} color={theme.tones.rose} />
      <Text className="min-w-0 flex-1 text-xs leading-5" style={{ color: theme.tones.rose }}>
        No payment recorded in the last 30 days
      </Text>
    </View>
  );
}
export function DebtRow({ debt, showTerm = false }: { debt: Debt; showTerm?: boolean }) {
  const progress = debtProgress(debt);
  const paidOff = debt.balanceCents === 0;
  return (
    <RowLink href={routes.debtDetail(debt.id)} className="items-start py-5">
      <ToneIcon icon="credit-card" tone={debt.color} />
      <View className="min-w-0 flex-1 gap-4">
        <View className="flex-row justify-between gap-3">
          <Text className="min-w-0 flex-1 text-sm font-medium">{debt.name}</Text>
          <Text className="text-sm font-semibold tabular-nums">
            {money(debt.balanceCents, debt.balanceCents % 100 === 0)}
          </Text>
        </View>
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <ProgressBar value={progress.ratio} tone={debt.color} />
          </View>
          <Chevron />
        </View>
        {paidOff ? (
          <PaidOffBadge />
        ) : (
          <View className="gap-1">
            <Text className="text-xs text-muted-foreground">
              {money(debt.paymentCents, debt.paymentCents % 100 === 0)}/month
              {showTerm ? ` · ${debt.term === 'short' ? 'Short-term' : 'Long-term'}` : ''}
            </Text>
            <Text className="text-xs text-muted-foreground">{debtPayoffLabel(debt)}</Text>
          </View>
        )}
        <DebtPaymentWarning debt={debt} />
      </View>
    </RowLink>
  );
}
export function DebtPaymentList({
  payments,
  showNames = false,
}: {
  payments: DebtPayment[];
  showNames?: boolean;
}) {
  return (
    <Card>
      {payments.length === 0 ? (
        <Text className="p-5 text-sm text-muted-foreground">No payments recorded yet.</Text>
      ) : (
        [...payments]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((payment, index) => (
            <View key={payment.id}>
              {index > 0 && <Divider />}
              <View className="flex-row items-center justify-between gap-3 px-5 py-4">
                <View className="min-w-0 flex-1 gap-1">
                  {showNames && (
                    <Text className="text-sm font-medium">
                      {payment.debtName}
                      {payment.debtId === null ? ' (removed)' : ''}
                    </Text>
                  )}
                  <Text className={showNames ? 'text-xs text-muted-foreground' : 'text-sm'}>
                    {dateLabel(payment.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  {payment.balanceAfterCents !== null && (
                    <Text className="text-xs text-muted-foreground">
                      Balance after: {money(payment.balanceAfterCents)}
                    </Text>
                  )}
                </View>
                <Text className="text-sm font-medium tabular-nums">
                  {money(payment.amountCents, payment.amountCents % 100 === 0)}
                </Text>
              </View>
            </View>
          ))
      )}
    </Card>
  );
}
