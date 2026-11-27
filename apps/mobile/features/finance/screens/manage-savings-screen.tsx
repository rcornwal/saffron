import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { RowLink, ToneIcon, Chevron, Divider, TextLink } from '../components/finance-ui';
export default function ManageSavingsScreen() {
  const { data } = useFinance();
  const unassigned = 100 - data.funds.reduce((sum, f) => sum + f.contributionPercent, 0);
  return (
    <Screen title="Manage savings">
      <Card>
        <RowLink href={routes.savingsSplit}>
          <View className="flex-1 gap-1">
            <Text className="text-sm font-medium">How to split new savings</Text>
          </View>
          <Chevron />
        </RowLink>
        <Divider />
        <RowLink href={routes.moveSavings}>
          <View className="flex-1 gap-1">
            <Text className="text-sm font-medium">Move money between funds</Text>
          </View>
          <Chevron />
        </RowLink>
      </Card>
      <Section title="Your funds" action={<TextLink href={routes.newFund}>New fund</TextLink>}>
        <Card>
          {data.funds.map((f, i) => (
            <View key={f.id}>
              {i > 0 && <Divider />}
              <RowLink href={routes.editFund(f.id)}>
                <ToneIcon icon={f.icon} tone={f.color} />
                <Text className="flex-1 text-sm font-medium">{f.name}</Text>
                <Chevron />
              </RowLink>
            </View>
          ))}
          {data.funds.length === 0 && (
            <Text className="p-5 text-sm text-muted-foreground">
              No funds yet. Create one to give your savings a purpose.
            </Text>
          )}
        </Card>
      </Section>
      {unassigned > 0 && (
        <Text className="text-sm leading-6 text-muted-foreground">
          {unassigned}% of each new contribution will stay unassigned until you adjust your split.
        </Text>
      )}
    </Screen>
  );
}
