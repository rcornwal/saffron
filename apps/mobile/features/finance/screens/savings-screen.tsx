import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { SavingsOverview } from '../components/savings-overview';
import {
  RowLink,
  ToneIcon,
  Chevron,
  Divider,
  ProgressBar,
  TextLink,
} from '../components/finance-ui';

export default function SavingsScreen() {
  const { data } = useFinance();
  return (
    <Screen title="Savings">
      <SavingsOverview />
      <Section title="Your funds" action={<TextLink href={routes.manageSavings}>Manage</TextLink>}>
        <Card>
          {data.funds.map((fund, index) => (
            <View key={fund.id}>
              {index > 0 && <Divider />}
              <RowLink href={routes.fund(fund.id)} className="items-start py-5">
                <ToneIcon icon={fund.icon} tone={fund.color} />
                <View className="flex-1 gap-3">
                  <View className="flex-row justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-sm font-medium">{fund.name}</Text>
                    <Text className="shrink-0 text-sm font-semibold tabular-nums">
                      {money(fund.balanceCents, fund.balanceCents % 100 === 0)}
                    </Text>
                  </View>
                  {fund.targetCents ? (
                    <>
                      <ProgressBar
                        value={Math.min(1, fund.balanceCents / fund.targetCents)}
                        tone={fund.color}
                      />
                      <Text className="text-xs text-muted-foreground">
                        {Math.round((fund.balanceCents / fund.targetCents) * 100)}% of{' '}
                        {money(fund.targetCents, fund.targetCents % 100 === 0)}
                      </Text>
                    </>
                  ) : (
                    <Text className="text-xs text-muted-foreground">Open-ended fund</Text>
                  )}
                </View>
                <Chevron />
              </RowLink>
            </View>
          ))}
          {data.funds.length > 0 && <Divider />}
          <RowLink href={routes.moveSavings} className="py-5">
            <ToneIcon icon="categories" tone="gray" />
            <Text className="flex-1 text-sm font-medium">Not assigned</Text>
            <Text className="shrink-0 text-sm font-semibold tabular-nums">
              {money(data.unallocatedSavingsCents, data.unallocatedSavingsCents % 100 === 0)}
            </Text>
            <Chevron />
          </RowLink>
        </Card>
      </Section>
      {data.funds.length === 0 && <TextLink href={routes.newFund}>Create a fund</TextLink>}
    </Screen>
  );
}
