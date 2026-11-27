import { useState } from 'react';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Amount } from '@/components/ui/amount';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { accountsSummary } from '../domain/accounts';
import { BankLogo } from '../components/bank-logo';
import { Divider } from '../components/finance-ui';
import type { ConnectedAccount } from '../domain/types';

export default function AccountsScreen() {
  const { data, updateAccount } = useFinance();
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState<ConnectedAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { groups, totalCents } = accountsSummary(data);
  function remove() {
    if (!removing) return;
    const message = updateAccount({ type: 'remove-account', id: removing.id });
    setError(message);
    if (!message) {
      setRemoving(null);
      if (data.accounts?.length === 1) setManaging(false);
    }
  }
  return (
    <Screen
      title="Accounts"
      action={
        // TODO: Launch the bank connection flow and import its selected accounts.
        <Button variant="ghost" size="sm" disabled>
          <Text className="text-sm font-medium text-primary">Add account</Text>
        </Button>
      }
    >
      <Card className="gap-2 p-6">
        <Text className="text-sm text-muted-foreground">Total balance</Text>
        <Amount>{money(totalCents)}</Amount>
      </Card>
      <Section
        title="Connected accounts"
        action={
          groups.length > 0 ? (
            <Button variant="ghost" size="sm" onPress={() => setManaging(!managing)}>
              <Text className="text-sm font-medium text-primary">
                {managing ? 'Done' : 'Manage'}
              </Text>
            </Button>
          ) : undefined
        }
      >
        {groups.length ? (
          groups.map(({ bank, accounts }) => (
            <Card key={bank.id}>
              <View className="flex-row items-center gap-3 px-5 py-5">
                <BankLogo bank={bank} />
                <Text className="min-w-0 flex-1 text-[17px] font-semibold">{bank.name}</Text>
              </View>
              {accounts.map((account) => (
                <View key={account.id}>
                  <Divider />
                  <View className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-5">
                    <View className="min-w-0 flex-1 gap-1" style={{ minWidth: 140 }}>
                      <Text className="text-sm font-medium">{account.name}</Text>
                      <Text className="text-xs leading-5 text-muted-foreground">
                        {account.type === 'checking' ? 'Checking' : 'Savings'} · {account.ownerName}
                      </Text>
                    </View>
                    <Text className="ml-auto text-base font-semibold tabular-nums" selectable>
                      {money(account.balanceCents)}
                    </Text>
                  </View>
                  {managing && (
                    <View className="items-end px-5 pb-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        accessibilityLabel={`Remove ${account.name}`}
                        onPress={() => {
                          setRemoving(account);
                          setError(null);
                        }}
                      >
                        <Text className="text-destructive">Remove</Text>
                      </Button>
                    </View>
                  )}
                </View>
              ))}
            </Card>
          ))
        ) : (
          <Card className="p-5">
            <Text className="text-sm text-muted-foreground">No accounts connected.</Text>
          </Card>
        )}
      </Section>
      <Dialog
        visible={!!removing}
        title="Remove account?"
        description={`Remove ${removing?.name ?? 'this account'} from your accounts? Your transaction history and savings funds will stay.`}
        onClose={() => setRemoving(null)}
      >
        {error && (
          <Text role="alert" className="text-sm leading-5 text-destructive">
            {error}
          </Text>
        )}
        <View className="flex-row justify-end gap-3">
          <Button variant="outline" onPress={() => setRemoving(null)}>
            <Text>Cancel</Text>
          </Button>
          <Button variant="destructive" onPress={remove}>
            <Text>Remove account</Text>
          </Button>
        </View>
      </Dialog>
    </Screen>
  );
}
