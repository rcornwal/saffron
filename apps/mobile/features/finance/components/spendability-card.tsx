import { Amount } from '@/components/ui/amount';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { spendabilitySummary } from '../domain/selectors';
import { CategoryPaceBadge } from './category-pace-badge';
import { SpendabilityPicker } from './spendability-picker';

export function SpendabilityCard() {
  const { data } = useFinance();
  const theme = useTheme();
  const [selected, setSelected] = useState('');
  const scope = spendabilitySummary(data, selected || undefined) ?? spendabilitySummary(data)!;
  const { household, category } = scope;
  return (
    <Card className="gap-3 p-6 md:flex-1 sm:p-7">
      <View className="flex-row items-center justify-between gap-3">
        <Amount className="text-primary" accessibilityLiveRegion="polite">
          {money(scope.safeCents, scope.safeCents % 100 === 0)}
        </Amount>
        {scope.pause && <CategoryPaceBadge id={scope.pause.id} />}
      </View>
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text className="text-sm">Safe to spend {category ? 'in' : 'across'}</Text>
        <SpendabilityPicker value={category?.id ?? ''} onChange={setSelected} />
        <Text className="text-sm">until {dateLabel(household.horizonDate)}</Text>
      </View>
      <Link href={routes.spendability(category?.id)} asChild>
        <Pressable
          accessibilityLabel="Explain safe to spend"
          className="min-h-11 self-start flex-row items-center gap-1 rounded-lg active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
        >
          <Text className="text-xs font-medium text-primary">See the breakdown</Text>
          <Icon name="chevron" size={12} color={theme.colors.primary} />
        </Pressable>
      </Link>
    </Card>
  );
}
