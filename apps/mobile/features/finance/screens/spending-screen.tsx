import { MotionView } from '@/components/ui/motion-view';
import { Amount } from '@/components/ui/amount';
import { useState } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { rootCategories } from '../domain/categories';
import { monthlyTransactions, monthlyEvents } from '../domain/monthly';
import { sum, categorySummary } from '../domain/selectors';
import {
  SegmentedControl,
  Divider,
  TransactionRow,
  EventRow,
  TextLink,
  RowLink,
  ToneIcon,
  Chevron,
} from '../components/finance-ui';

export default function SpendingScreen() {
  const { data } = useFinance();
  const theme = useTheme();
  const [view, setView] = useState<'month' | 'day' | 'calendar'>('month');
  const [selected, setSelected] = useState(data.period.today);
  const [includeExpected, setIncludeExpected] = useState(false);
  const [year, month] = data.period.month.split('-').map(Number);
  const days = new Date(year!, month!, 0).getDate();
  const offset = (new Date(year!, month! - 1, 1).getDay() + 6) % 7;
  const rows = data.transactions.filter((item) => item.date === selected);
  const expected = data.events.filter((item) => item.date === selected);
  const monthlyCents = sum(monthlyTransactions(data).map((item) => item.amountCents));
  const expectedCents = sum(
    monthlyEvents(data)
      .filter(
        (item) => item.kind === 'expense' && (item.date >= data.period.today || !!item.billId),
      )
      .map((item) => item.amountCents),
  );
  const key = (day: number) => `${data.period.month}-${String(day).padStart(2, '0')}`;
  function moveDay(direction: number) {
    const next = Math.min(days, Math.max(1, Number(selected.slice(-2)) + direction));
    setSelected(key(next));
  }
  const dayContent = (
    <Section
      title={
        selected === data.period.today
          ? 'Today · ' + dateLabel(selected)
          : dateLabel(selected, { weekday: 'long', month: 'short', day: 'numeric' })
      }
      action={<TextLink href={routes.transactions}>All activity</TextLink>}
    >
      <Card>
        {rows.length === 0 && expected.length === 0 ? (
          <Text className="p-5 text-sm text-muted-foreground">No activity for this day.</Text>
        ) : (
          <>
            {rows.map((item, index) => (
              <View key={item.id}>
                {index > 0 && <Divider />}
                <TransactionRow item={item} />
              </View>
            ))}
            {expected.map((item, index) => (
              <View key={item.id}>
                {(rows.length > 0 || index > 0) && <Divider />}
                <EventRow item={item} />
              </View>
            ))}
          </>
        )}
      </Card>
    </Section>
  );
  return (
    <Screen title="Spending" subtitle={data.period.label}>
      <SegmentedControl
        value={view}
        onChange={setView}
        options={[
          { value: 'month', label: 'Month' },
          { value: 'day', label: 'Day' },
          { value: 'calendar', label: 'Calendar' },
        ]}
      />
      {view === 'calendar' && (
        <MotionView key="calendar" subtle className="gap-6">
          <Card className="p-4">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-sm font-semibold">{data.period.label}</Text>
              <Text className="text-xs text-muted-foreground">
                {money(monthlyCents, true)} spent
              </Text>
            </View>
            <View className="flex-row">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => (
                <View key={index} className="flex-1 items-center pb-2">
                  <Text className="text-[11px] text-muted-foreground">{label}</Text>
                </View>
              ))}
            </View>
            <View className="flex-row flex-wrap">
              {Array.from({ length: offset }, (_, index) => (
                <View key={`blank-${index}`} style={{ width: '14.2857%' }} />
              ))}
              {Array.from({ length: days }, (_, index) => {
                const date = key(index + 1);
                const active = date === selected;
                const future = date > data.period.today;
                const actual = sum(
                  data.transactions
                    .filter((item) => item.date === date)
                    .map((item) => item.amountCents),
                );
                const planned = data.events.filter((item) => item.date === date);
                const amount =
                  actual ||
                  sum(
                    planned
                      .filter((item) => item.kind !== 'income')
                      .map((item) => item.amountCents),
                  );
                return (
                  <Pressable
                    role="button"
                    key={date}
                    accessibilityLabel={`Select ${dateLabel(date, { month: 'long', day: 'numeric' })}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelected(date)}
                    style={{ width: '14.2857%' }}
                    className="min-h-[60px] items-center justify-start rounded-xl pb-2 pt-1 active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                  >
                    <View
                      className={cn(
                        'h-7 w-7 items-center justify-center rounded-full',
                        active && 'bg-[#7c3aed]',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[13px]',
                          active
                            ? 'font-semibold text-white'
                            : future
                              ? 'text-muted-foreground'
                              : 'text-foreground',
                        )}
                      >
                        {index + 1}
                      </Text>
                    </View>
                    {amount > 0 ? (
                      <Text
                        className={cn(
                          'mt-1 text-[9px] tabular-nums',
                          future ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {future ? '· ' : ''}
                        {money(amount, true)}
                      </Text>
                    ) : planned.some((item) => item.kind === 'income') ? (
                      <View className="mt-2 h-1 w-1 rounded-full bg-primary" />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            <View className="mt-2 flex-row items-center gap-2 border-t border-border/50 pt-3">
              <View className="h-1.5 w-1.5 rounded-full bg-primary" />
              <Text className="text-[11px] text-muted-foreground">
                Purple amounts and dots are expected activity.
              </Text>
            </View>
          </Card>
          {dayContent}
          <Card>
            <RowLink href={routes.subscriptions}>
              <ToneIcon icon="repeat" tone="purple" />
              <Text className="flex-1 text-sm font-medium">Subscriptions</Text>
              <Chevron />
            </RowLink>
          </Card>
        </MotionView>
      )}
      {view === 'day' && (
        <MotionView key="day" subtle className="gap-6">
          <View className="flex-row items-center justify-between">
            <Pressable
              role="button"
              accessibilityLabel="Previous day"
              disabled={Number(selected.slice(-2)) === 1}
              onPress={() => moveDay(-1)}
              className="h-11 w-11 items-center justify-center rounded-full bg-card disabled:opacity-30"
            >
              <Icon name="back" size={18} />
            </Pressable>
            <Text className="text-sm font-medium">
              {dateLabel(selected, { weekday: 'short', month: 'short', day: 'numeric' })}
            </Text>
            <Pressable
              role="button"
              accessibilityLabel="Next day"
              disabled={Number(selected.slice(-2)) === days}
              onPress={() => moveDay(1)}
              className="h-11 w-11 items-center justify-center rounded-full bg-card disabled:opacity-30"
            >
              <Icon name="chevron" size={18} />
            </Pressable>
          </View>
          {dayContent}
        </MotionView>
      )}
      {view === 'month' && (
        <MotionView key="month" subtle className="gap-6">
          <Card className="gap-3 p-6">
            <Text className="text-sm text-muted-foreground">
              {includeExpected ? 'Spent + expected purchases' : 'Spent so far'}
            </Text>
            <Amount>{money(monthlyCents + (includeExpected ? expectedCents : 0), true)}</Amount>
            <View className="mt-2 flex-row items-center justify-between gap-3">
              <Text className="flex-1 text-sm">Include expected purchases</Text>
              <Switch
                accessibilityLabel="Include expected purchases"
                value={includeExpected}
                onValueChange={setIncludeExpected}
                trackColor={{
                  false: theme.isDark ? '#3a3a3c' : '#e5e5ea',
                  true: theme.solidTones.purple,
                }}
                thumbColor={includeExpected ? '#f5efff' : theme.isDark ? '#8e8e93' : '#b8b8bd'}
                {...(Platform.OS === 'web' ? { activeThumbColor: '#f5efff' } : {})}
                ios_backgroundColor={theme.isDark ? '#3a3a3c' : '#e5e5ea'}
              />
            </View>
            {includeExpected && (
              <Text className="text-xs leading-5 text-muted-foreground">
                Includes {money(expectedCents, true)} in upcoming bills. These have not posted.
              </Text>
            )}
          </Card>
          <Section
            title="By category"
            action={<TextLink href={routes.categories}>Manage</TextLink>}
          >
            <Card>
              {rootCategories(data)
                .filter((item) => {
                  const summary = categorySummary(data, item.id)!;
                  return (
                    summary.isFlexible ||
                    summary.spentCents > 0 ||
                    summary.expectedPurchaseCents > 0
                  );
                })
                .map((category, index) => {
                  const summary = categorySummary(data, category.id)!;
                  const amount =
                    summary.spentCents + (includeExpected ? summary.expectedPurchaseCents : 0);
                  return (
                    <View key={category.id}>
                      {index > 0 && <Divider />}
                      <RowLink href={routes.category(category.id)}>
                        <ToneIcon icon={category.icon} tone={category.color} />
                        <Text className="flex-1 text-sm font-medium">{category.name}</Text>
                        <Text className="text-sm font-medium tabular-nums">
                          {money(amount, true)}
                        </Text>
                        <Chevron />
                      </RowLink>
                    </View>
                  );
                })}
            </Card>
          </Section>
        </MotionView>
      )}
    </Screen>
  );
}
