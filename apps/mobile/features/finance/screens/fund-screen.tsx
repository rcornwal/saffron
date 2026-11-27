import { Amount } from '@/components/ui/amount';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { ProgressBar, Divider, InfoNote, TextLink } from '../components/finance-ui';

export default function FundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useFinance();
  const fund = data.funds.find((item) => item.id === id);
  if (!fund)
    return (
      <Screen title="Fund not found">
        <TextLink href={routes.savings}>Back to savings</TextLink>
      </Screen>
    );
  const unassignedPercent =
    100 - data.funds.reduce((sum, item) => sum + item.contributionPercent, 0);
  return (
    <Screen
      title={fund.name}
      subtitle="Savings fund"
      action={<TextLink href={routes.editFund(fund.id)}>Edit</TextLink>}
    >
      <Card className="gap-4 p-6">
        <Text className="text-sm text-muted-foreground">Current fund balance</Text>
        <Amount>{money(fund.balanceCents, fund.balanceCents % 100 === 0)}</Amount>
        {fund.targetCents ? (
          <>
            <ProgressBar
              value={Math.min(1, fund.balanceCents / fund.targetCents)}
              tone={fund.color}
            />
            <Text className="text-sm text-muted-foreground">
              {money(Math.max(0, fund.targetCents - fund.balanceCents), true)} to reach{' '}
              {money(fund.targetCents, fund.targetCents % 100 === 0)}
            </Text>
          </>
        ) : (
          <Text className="text-sm text-muted-foreground">No goal amount.</Text>
        )}
      </Card>
      <Section
        title="How to split new savings"
        action={<TextLink href={routes.savingsSplit}>Adjust</TextLink>}
      >
        <Card>
          {data.funds.map((item, index) => (
            <View key={item.id}>
              {index > 0 && <Divider />}
              <View className="flex-row items-center justify-between px-5 py-4">
                <Text className="text-sm">{item.name}</Text>
                <Text className="text-sm font-medium">{item.contributionPercent}%</Text>
              </View>
            </View>
          ))}
          {unassignedPercent > 0 && (
            <>
              <Divider />
              <View className="flex-row items-center justify-between px-5 py-4">
                <Text className="text-sm">Not assigned yet</Text>
                <Text className="text-sm font-medium">{unassignedPercent}%</Text>
              </View>
            </>
          )}
        </Card>
      </Section>
      <InfoNote>
        {fund.contributionPercent}% of new savings goes to this fund. Your current balance stays the
        same.
      </InfoNote>
    </Screen>
  );
}
