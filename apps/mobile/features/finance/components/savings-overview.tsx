import { Amount } from '@/components/ui/amount';
import { View } from 'react-native';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { savingsSummary } from '../domain/selectors';
export function SavingsOverview() {
  const { data } = useFinance();
  const theme = useTheme();
  const summary = savingsSummary(data);
  const segments = [
    ...data.funds.map((f) => ({ name: f.name, amount: f.balanceCents, color: f.color })),
    { name: 'Not assigned yet', amount: data.unallocatedSavingsCents, color: 'gray' as const },
  ];
  return (
    <Card className="gap-5 p-6">
      <View className="gap-2">
        <Text className="text-sm text-muted-foreground">Total savings</Text>
        <Amount>{money(summary.totalCents, summary.totalCents % 100 === 0)}</Amount>
        <Text className="text-sm leading-6 text-muted-foreground">
          Your current savings balance across all funds.
        </Text>
      </View>
      {summary.totalCents > 0 && (
        <View
          className="h-3 flex-row overflow-hidden rounded-full"
          accessibilityLabel={segments.map((s) => `${s.name}: ${money(s.amount)}`).join(', ')}
        >
          {segments
            .filter((s) => s.amount > 0)
            .map((s) => (
              <View
                key={s.name}
                style={{
                  width: `${(s.amount / summary.totalCents) * 100}%`,
                  backgroundColor: theme.solidTones[s.color],
                }}
              />
            ))}
        </View>
      )}
    </Card>
  );
}
