import { transactionAllocations } from '../domain/transaction-allocations';
import { routes } from '@/lib/navigation/routes';
import { useState } from 'react';
import { View, TextInput } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { monthlyTransactions } from '../domain/monthly';
import { categoryLabel } from '../domain/categories';
import { useFinance } from '../finance-provider';
import { Divider, TransactionRow, SegmentedControl, TextLink } from '../components/finance-ui';

export default function TransactionsScreen() {
  const { data } = useFinance();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'posted' | 'pending'>('all');
  const transactions = [...monthlyTransactions(data)].reverse().filter(
    (item) =>
      (filter === 'all' || item.status === filter) &&
      `${item.name} ${transactionAllocations(item)
        .map((split) => categoryLabel(data, split.categoryId))
        .join(' ')}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <Screen title="Transactions" subtitle={data.period.label}>
      {!!data.pendingReview?.length && (
        <Card className="flex-row items-center justify-between gap-3 px-5 py-3">
          <Text className="flex-1 text-sm">{data.pendingReview.length} transactions to review</Text>
          <TextLink href={routes.review}>Review</TextLink>
        </Card>
      )}
      <View className="min-h-12 flex-row items-center gap-3 rounded-2xl border border-border/60 bg-card px-4">
        <Icon name="search" size={19} color={theme.colors.muted} />
        <TextInput
          accessibilityLabel="Search transactions"
          placeholder="Search transactions"
          value={query}
          onChangeText={setQuery}
          placeholderTextColor={theme.colors.muted}
          className="min-h-12 flex-1 text-base text-foreground web:outline-none"
        />
      </View>
      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'posted', label: 'Posted' },
          { value: 'pending', label: 'Pending' },
        ]}
      />
      <Card>
        {transactions.length ? (
          transactions.map((item, index) => (
            <View key={item.id}>
              {index > 0 && <Divider />}
              <TransactionRow item={item} showDate />
            </View>
          ))
        ) : (
          <Text className="p-6 text-center text-sm text-muted-foreground">
            No transactions match your search.
          </Text>
        )}
      </Card>
    </Screen>
  );
}
