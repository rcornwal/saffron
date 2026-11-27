import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Dialog } from '@/components/ui/dialog';
import { routes } from '@/lib/navigation/routes';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { CategoryPicker } from '../components/category-picker';
import { SavingsField, SavingsError } from '../components/savings-fields';
import { TextLink } from '../components/finance-ui';
import { parseMoney } from '@/lib/money-input';
import { savingsBalance, validateSavingsAction } from '../domain/savings';
export default function MoveSavingsScreen() {
  const { data, updateSavings } = useFinance();
  const router = useRouter();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(data.funds[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const available = savingsBalance(data, from) ?? 0;
  const destinationBalance = savingsBalance(data, to) ?? 0;
  const cents = parseMoney(amount) ?? 0;
  const options = [
    { value: '', label: 'Not assigned yet', icon: 'categories', tone: 'gray' as const },
    ...data.funds.map((f) => ({ value: f.id, label: f.name, icon: f.icon, tone: f.color })),
  ];
  const action = { type: 'move-savings' as const, from, to, amountCents: cents };
  function review() {
    const message = validateSavingsAction(data, action);
    setError(message);
    if (!message) setConfirm(true);
  }
  function move() {
    const message = updateSavings(action);
    setError(message);
    setConfirm(false);
    if (!message) router.replace(routes.savings);
  }
  function changeSource(value: string) {
    setFrom(value);
    setAmount('');
    setError(null);
    if (value === to) setTo(options.find((o) => o.value !== value)?.value ?? '');
  }
  return (
    <Screen title="Move money between funds">
      <Text className="text-sm leading-6 text-muted-foreground">
        Give money you’ve already saved a different purpose. Your total savings stays the same; no
        money moves between bank accounts.
      </Text>
      {data.funds.length === 0 ? (
        <TextLink href={routes.newFund}>Create a fund first</TextLink>
      ) : (
        <Card className="w-full max-w-xl gap-6 p-6">
          <View className="gap-2">
            <Text className="text-sm font-medium">From</Text>
            <View className="flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <CategoryPicker
                  label="Move from"
                  value={from}
                  onChange={changeSource}
                  options={options}
                />
              </View>
              <View className="shrink-0 items-end gap-1">
                <Text className="text-sm font-medium tabular-nums">{money(available)}</Text>
                <Text className="text-xs text-muted-foreground">available</Text>
              </View>
            </View>
          </View>
          <View className="gap-2">
            <Text className="text-sm font-medium">To</Text>
            <View className="flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <CategoryPicker
                  label="Move to"
                  value={to}
                  onChange={(value) => {
                    setTo(value);
                    setError(null);
                  }}
                  options={options.filter((o) => o.value !== from)}
                />
              </View>
              <View className="shrink-0 items-end gap-1">
                <Text className="text-sm font-medium tabular-nums">
                  {money(destinationBalance)}
                </Text>
                <Text className="text-xs text-muted-foreground">current balance</Text>
              </View>
            </View>
          </View>
          <View className="gap-2">
            <SavingsField
              label="Amount ($)"
              currency
              numeric
              value={amount}
              onChange={(v) => {
                setAmount(v);
                setError(null);
              }}
            />
            <Slider
              label="Amount to move"
              value={Math.min(available, cents)}
              max={available}
              onChange={(v) => {
                setAmount((v / 100).toFixed(2));
                setError(null);
              }}
            />
          </View>
          <SavingsError message={error} />
          <View className="flex-row justify-end gap-3">
            <Button
              className="min-h-12"
              variant="outline"
              onPress={() => router.replace(routes.manageSavings)}
            >
              <Text>Cancel</Text>
            </Button>
            <Button className="min-h-12" onPress={review}>
              <Text>Move</Text>
            </Button>
          </View>
        </Card>
      )}
      <Dialog
        visible={confirm}
        title="Move savings?"
        onClose={() => setConfirm(false)}
        description={`Move ${money(cents)} from ${options.find((o) => o.value === from)?.label} to ${options.find((o) => o.value === to)?.label}? This updates your current balances. Future contribution percentages stay the same.`}
      >
        <View className="flex-row justify-end gap-3">
          <Button className="min-h-12" variant="outline" onPress={() => setConfirm(false)}>
            <Text>Cancel</Text>
          </Button>
          <Button className="min-h-12" onPress={move}>
            <Text>Move money</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
