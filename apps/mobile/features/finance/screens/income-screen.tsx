import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { sum } from '../domain/selectors';
import { upcomingIncomeDates, incomeFrequencies, sourceAmount } from '../domain/income';
import { Stat, Divider, TextLink, RowLink, ToneIcon, Chevron } from '../components/finance-ui';
export default function IncomeScreen() {
  const { data } = useFinance();
  const sources = data.incomeSources ?? [];
  const received = data.receivedIncome
    .filter(
      (item) =>
        (!item.kind || item.kind === 'income') &&
        item.date.startsWith(data.period.month) &&
        item.date <= data.period.today,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const expected = data.events
    .filter(
      (item) =>
        item.kind === 'income' &&
        item.date >= data.period.today &&
        item.date.startsWith(data.period.month),
    )
    .map((item) => ({ ...item, variable: item.amountBasis === 'historical', unknown: false }));
  const unknown = sources
    .filter((source) => sourceAmount(data, source) === null)
    .flatMap((source) => {
      const date = upcomingIncomeDates(data, source, 3660)[0];
      return date && date.startsWith(data.period.month)
        ? [
            {
              id: `unknown:${source.id}`,
              name: source.name,
              date,
              amountCents: 0,
              variable: source.frequency !== 'once',
              unknown: true,
            },
          ]
        : [];
    });
  const upcoming = [...expected, ...unknown].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Screen title="Income" subtitle={data.period.label}>
      <Card className="gap-4 p-6">
        <View className="flex-row gap-6">
          <Stat
            label="Received this month"
            amount={sum(received.map((item) => item.amountCents))}
          />
          <Stat
            label="Expected this month"
            amount={sum(expected.map((item) => item.amountCents))}
          />
        </View>
        {upcoming.some((item) => item.variable) && (
          <Text className="text-xs text-muted-foreground">
            Expected income includes estimates from past deposits.
          </Text>
        )}
        {unknown.length > 0 && (
          <Text className="text-xs text-muted-foreground">
            Payments without an amount aren’t included in the expected total.
          </Text>
        )}
      </Card>
      <Section
        title="Income sources"
        action={<TextLink href={routes.newIncome}>Add source</TextLink>}
      >
        <Card>
          {sources.length === 0 ? (
            <Text className="p-5 text-sm text-muted-foreground">No income sources yet.</Text>
          ) : (
            sources.map((source, index) => {
              const amount = sourceAmount(data, source);
              const date = upcomingIncomeDates(data, source, 3660)[0];
              const variable = source.amountCents === null && source.frequency !== 'once';
              return (
                <View key={source.id}>
                  {index > 0 && <Divider />}
                  <RowLink href={routes.editIncome(source.id)} className="py-5">
                    <ToneIcon icon="income" tone="green" />
                    <View className="min-w-0 flex-1 gap-2">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-medium">{source.name}</Text>
                      </View>
                      <Text className="text-xs text-muted-foreground">
                        {
                          incomeFrequencies.find((option) => option.value === source.frequency)
                            ?.label
                        }
                        {date ? ` · ${dateLabel(date)}` : ''}
                      </Text>
                      <Text className="text-sm tabular-nums">
                        {amount === null
                          ? 'Amount not set'
                          : `${variable ? 'Estimated ' : ''}${money(amount, amount % 100 === 0)} per payment`}
                      </Text>
                    </View>
                    <Chevron />
                  </RowLink>
                </View>
              );
            })
          )}
        </Card>
      </Section>
      <Section title="Upcoming income">
        <Card>
          {upcoming.length === 0 ? (
            <Text className="p-5 text-sm text-muted-foreground">
              No more income expected this month.
            </Text>
          ) : (
            upcoming.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <View className="gap-2 px-5 py-5">
                  <View className="flex-row justify-between gap-3">
                    <Text className="min-w-0 flex-1 text-sm font-medium">{item.name}</Text>
                    <Text className="text-sm font-semibold tabular-nums">
                      {item.unknown
                        ? 'Not set'
                        : `${item.variable ? 'Est. ' : ''}${money(item.amountCents, item.amountCents % 100 === 0)}`}
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-xs text-muted-foreground">
                      Expected {dateLabel(item.date)} · Not received
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </Card>
      </Section>
      <Section title="Received">
        <Card>
          {received.length === 0 ? (
            <Text className="p-5 text-sm text-muted-foreground">
              No income received this month.
            </Text>
          ) : (
            received.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <View className="flex-row items-center justify-between gap-3 px-5 py-4">
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className="text-sm font-medium">{item.name}</Text>
                    <Text className="text-xs text-muted-foreground">
                      {dateLabel(item.date)} · Received
                    </Text>
                  </View>
                  <Text className="text-sm font-medium tabular-nums">
                    {money(item.amountCents, item.amountCents % 100 === 0)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Card>
      </Section>
    </Screen>
  );
}
