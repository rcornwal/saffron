import { useState } from 'react';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/components/theme/theme-provider';
import { useFinance } from '../finance-provider';
import { SegmentedControl, Divider } from '../components/finance-ui';

export default function SettingsScreen() {
  const { data, reset } = useFinance();
  const theme = useTheme();
  const [resetDone, setResetDone] = useState(false);
  const rows = [
    ['Household', data.household.name],
    ['Members', data.household.members.join(' & ')],
    ['Currency', data.household.currency],
    ['Timezone', data.household.timeZone],
  ];
  return (
    <Screen title="Settings">
      <Section title="Appearance">
        <Card className="gap-3 p-4">
          <SegmentedControl
            value={theme.appearance}
            onChange={theme.setAppearance}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </Card>
      </Section>
      <Section title="Household">
        <Card>
          {rows.map(([label, value], index) => (
            <View key={label}>
              {index > 0 && <Divider />}
              <View className="gap-1 px-5 py-4">
                <Text className="text-xs text-muted-foreground">{label}</Text>
                <Text className="text-sm">{value}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>
      <Section title="Demo data">
        <Card className="gap-3 p-5">
          <Text className="text-sm leading-6 text-muted-foreground">
            Restore the original sample data. Your sign-in stays the same.
          </Text>
          <Button
            variant="outline"
            className="min-h-12 self-start"
            onPress={() => {
              reset();
              setResetDone(true);
            }}
          >
            <Text>Reset demo data</Text>
          </Button>
          {resetDone && (
            <Text accessibilityLiveRegion="polite" className="text-sm text-primary">
              Sample data restored.
            </Text>
          )}
        </Card>
      </Section>
    </Screen>
  );
}
