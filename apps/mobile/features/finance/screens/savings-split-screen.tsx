import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { SavingsField, SavingsError } from '../components/savings-fields';
import { TextLink } from '../components/finance-ui';
export default function SavingsSplitScreen() {
  const { data, updateSavings } = useFinance();
  const router = useRouter();
  const [values, setValues] = useState(() =>
    Object.fromEntries(data.funds.map((f) => [f.id, String(f.contributionPercent)])),
  );
  const [error, setError] = useState<string | null>(null);
  const valid = data.funds.every(
    (f) => /^\d{1,3}$/.test(values[f.id] ?? '') && Number(values[f.id]) <= 100,
  );
  const total = Object.values(values).reduce((sum, value) => sum + (Number(value) || 0), 0);
  function save() {
    if (!valid) {
      setError('Enter a whole percentage from 0 to 100 for each fund.');
      return;
    }
    const message = updateSavings({
      type: 'split-savings',
      percentages: Object.fromEntries(
        Object.entries(values).map(([id, value]) => [id, Number(value)]),
      ),
    });
    setError(message);
    if (!message) router.replace(routes.manageSavings);
  }
  return (
    <Screen title="How to split new savings">
      <Text className="text-sm leading-6 text-muted-foreground">
        When money arrives in your savings accounts by deposit or transfer, we’ll divide it among
        your funds using these percentages. Track different goals without opening more bank
        accounts.
      </Text>
      {data.funds.length === 0 ? (
        <TextLink href={routes.newFund}>Create a fund first</TextLink>
      ) : (
        <>
          <Card className="w-full max-w-xl gap-6 p-6">
            {data.funds.map((f) => (
              <View key={f.id} className="gap-2">
                <SavingsField
                  label={`${f.name} (%)`}
                  value={values[f.id] ?? '0'}
                  numeric
                  onChange={(v) => {
                    setValues((current) => ({ ...current, [f.id]: v }));
                    setError(null);
                  }}
                />
                <Slider
                  label={`${f.name} contribution percentage`}
                  value={Math.min(100, Math.max(0, Number(values[f.id]) || 0))}
                  max={100}
                  onChange={(v) => {
                    setValues((current) => ({ ...current, [f.id]: String(v) }));
                    setError(null);
                  }}
                />
              </View>
            ))}
            <Text accessibilityLiveRegion="polite" className="text-sm font-medium">
              {!valid
                ? 'Check the percentages above.'
                : total > 100
                  ? `${total}% assigned. Reduce by ${total - 100}% to save.`
                  : `${total}% to funds · ${100 - total}% stays unassigned`}
            </Text>
            <SavingsError message={error} />
            <View className="flex-row justify-end gap-3">
              <Button
                className="min-h-12"
                variant="outline"
                onPress={() => router.replace(routes.manageSavings)}
              >
                <Text>Cancel</Text>
              </Button>
              <Button className="min-h-12" onPress={save} disabled={!valid || total > 100}>
                <Text>Save split</Text>
              </Button>
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
