import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Dialog } from '@/components/ui/dialog';
import { routes } from '@/lib/navigation/routes';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import type { Tone } from '../domain/types';
import { parseMoney } from '@/lib/money-input';
import { SavingsField, SavingsError } from '../components/savings-fields';
import { TextLink } from '../components/finance-ui';
export default function FundEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, updateSavings } = useFinance();
  const existing = data.funds.find((f) => f.id === id);
  const newId = useRef(
    `fund-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  ).current;
  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState<Tone>(existing?.color ?? 'purple');
  const [target, setTarget] = useState(
    existing?.targetCents ? String(existing.targetCents / 100) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  if (id && !existing)
    return (
      <Screen title="Fund not found">
        <TextLink href={routes.manageSavings}>Back to manage savings</TextLink>
      </Screen>
    );
  function save() {
    const targetCents = target.trim() ? parseMoney(target) : null;
    if (target.trim() && targetCents === null) {
      setError('Enter a valid goal amount, with up to two decimal places.');
      return;
    }
    const message = updateSavings({
      type: 'save-fund',
      id: id ?? newId,
      draft: { name, color, targetCents },
    });
    setError(message);
    if (!message) router.replace(routes.manageSavings);
  }
  function remove() {
    const message = updateSavings({ type: 'delete-fund', id: id! });
    setError(message);
    setDeleting(false);
    if (!message) router.replace(routes.manageSavings);
  }
  return (
    <Screen title={existing ? 'Edit fund' : 'New fund'}>
      <Card className="w-full max-w-xl gap-6 p-6">
        <SavingsField
          label="Fund name"
          value={name}
          onChange={setName}
          placeholder="e.g. Holiday"
        />
        <View className="gap-3">
          <Text className="text-sm font-medium">Color</Text>
          <ColorPicker label="Fund color" value={color} onChange={setColor} />
        </View>
        <SavingsField
          label="Goal amount (optional)"
          currency
          value={target}
          onChange={setTarget}
          numeric
          placeholder="No goal amount"
        />
        <Text className="text-xs leading-5 text-muted-foreground">
          Leave the goal blank for a fund you can keep adding to.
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
          <Button className="min-h-12" onPress={save}>
            <Text>{existing ? 'Save changes' : 'Create fund'}</Text>
          </Button>
        </View>
      </Card>
      {existing && (
        <Button variant="ghost" className="min-h-12 self-start" onPress={() => setDeleting(true)}>
          <Text className="text-destructive">Delete fund</Text>
        </Button>
      )}
      <Dialog
        visible={deleting}
        title="Delete fund?"
        onClose={() => setDeleting(false)}
        description={`${existing?.name} will be removed. Its ${money(existing?.balanceCents ?? 0)} will become unassigned. Your total saved stays the same. Its share of future contributions will also stay unassigned until you change the split.`}
      >
        <View className="flex-row justify-end gap-3">
          <Button className="min-h-12" variant="outline" onPress={() => setDeleting(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button className="min-h-12" variant="destructive" onPress={remove}>
            <Text>Delete fund</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
