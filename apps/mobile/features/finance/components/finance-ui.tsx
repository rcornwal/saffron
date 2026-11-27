import { MotionSurface } from '@/components/ui/motion-surface';
import { MotionPressable } from '@/components/ui/motion-pressable';
import { useMotionValue } from '@/components/ui/use-motion-value';
import { Animated, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { Amount } from '@/components/ui/amount';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
import { money, dateLabel } from '@/lib/format';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { categoryInfo, categoryLabel } from '../domain/categories';
import type { Tone, Transaction, PlannedEvent } from '../domain/types';

export function TextLink({ href, children }: { href: Href; children: string }) {
  return (
    <Link href={href} asChild>
      <MotionPressable className="min-h-11 justify-center rounded-lg px-1 active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring">
        <Text className="text-sm font-medium text-primary">{children}</Text>
      </MotionPressable>
    </Link>
  );
}
export function RowLink({
  href,
  children,
  className,
  label,
}: {
  href: Href;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <Link href={href} asChild>
      <MotionPressable
        pressScale={0.994}
        accessibilityLabel={label}
        className={cn(
          'min-h-16 flex-row items-center gap-3 px-5 py-4 active:bg-secondary web:outline-none web:transition-colors web:duration-100 web:hover:bg-secondary/60 web:focus-visible:ring-2 web:focus-visible:ring-inset web:focus-visible:ring-ring',
          className,
        )}
      >
        {children}
      </MotionPressable>
    </Link>
  );
}
export function ToneIcon({ icon, tone = 'purple' }: { icon: string; tone?: Tone }) {
  const { tones } = useTheme();
  return (
    <View
      className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
      style={{ backgroundColor: tones[tone] + '15' }}
    >
      <Icon name={icon} size={20} color={tones[tone]} />
    </View>
  );
}
export function Chevron() {
  const theme = useTheme();
  return <Icon name="chevron" size={15} color={theme.colors.muted} />;
}
export function Divider() {
  return <View className="mx-5 h-px bg-border/50" />;
}
export function ProgressBar({
  value,
  tone = 'purple',
  marker,
}: {
  value: number;
  tone?: Tone;
  marker?: number;
}) {
  const { tones, solidTones } = useTheme();
  const ratio = Number.isFinite(value) ? value : 0;
  const filled = Math.min(1, Math.max(0, ratio));
  const expected = marker !== undefined ? Math.min(1, Math.max(0, marker)) : undefined;
  const overflowStart = expected ?? (ratio > 1 ? 0 : filled);
  const fillMotion = useMotionValue(filled, 180, false);
  const overflowMotion = useMotionValue(overflowStart, 180, false);
  const markerMotion = useMotionValue(expected ?? 0, 180, false);
  const percent = (
    value:
      | Animated.AnimatedInterpolation<number>
      | Animated.Value
      | Animated.AnimatedSubtraction<number>,
  ) => value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  return (
    <View
      className="relative h-[6px] overflow-visible rounded-full bg-secondary"
      accessibilityLabel={`${Math.round(ratio * 100)} percent`}
    >
      <MotionSurface
        className="h-full rounded-full"
        style={{ width: percent(fillMotion), backgroundColor: tones[tone] }}
      />
      {filled > overflowStart && (
        <MotionSurface
          className="absolute h-full rounded-full"
          style={{
            left: percent(overflowMotion),
            width: percent(Animated.subtract(fillMotion, overflowMotion)),
            backgroundColor: solidTones.rose,
          }}
        />
      )}
      {expected !== undefined && (
        <MotionSurface
          className="absolute -top-1 h-[14px] w-[4px] rounded-full"
          style={{
            left: percent(markerMotion),
            transform: [{ translateX: -2 }],
            backgroundColor: tones[tone],
          }}
        />
      )}
    </View>
  );
}
export function Stat({
  label,
  amount,
  caption,
}: {
  label: string;
  amount: number;
  caption?: string;
}) {
  return (
    <View className="min-w-0 flex-1 justify-between gap-2">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <View className="gap-1">
        <Amount size="stat">{money(amount, true)}</Amount>
        {caption && <Text className="text-xs text-muted-foreground">{caption}</Text>}
      </View>
    </View>
  );
}
export function TransactionRow({
  item,
  showDate = false,
}: {
  item: Transaction;
  showDate?: boolean;
}) {
  const { data } = useFinance();
  const category = categoryInfo(data, item.categoryId)!;
  return (
    <RowLink href={routes.transaction(item.id)}>
      <ToneIcon icon={category.icon} tone={category.color} />
      <View className="min-w-0 flex-1 gap-1">
        <Text numberOfLines={1} className="text-sm font-medium">
          {item.name}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {showDate ? `${dateLabel(item.date)} · ` : ''}
          {item.originalAmountCents
            ? 'Part of a split transaction'
            : item.splits
              ? 'Split across categories'
              : categoryLabel(data, item.categoryId)}
          {item.status === 'pending' ? ' · Pending' : ''}
        </Text>
      </View>
      <Text className="text-sm font-medium tabular-nums">{money(item.amountCents)}</Text>
      <Chevron />
    </RowLink>
  );
}
export function EventRow({ item }: { item: PlannedEvent }) {
  const { data } = useFinance();
  const category = data.categories.find((value) => value.id === item.categoryId);
  const href = item.billId
    ? routes.bill(item.billId)
    : item.kind === 'income'
      ? routes.income
      : item.debtId
        ? routes.debtDetail(item.debtId)
        : item.categoryId
          ? routes.category(item.categoryId)
          : routes.savings;
  return (
    <RowLink href={href}>
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-secondary">
        <Text className="text-[10px] uppercase text-muted-foreground">
          {dateLabel(item.date, { month: 'short' })}
        </Text>
        <Text className="text-lg font-medium leading-5">{Number(item.date.slice(-2))}</Text>
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-sm font-medium" numberOfLines={1}>
          {item.name}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {item.certainty === 'uncertain' ? 'Estimated' : 'Expected'}
          {category ? ` · ${category.name}` : ' income'}
        </Text>
      </View>
      <Text
        className={cn('text-sm font-medium tabular-nums', item.kind === 'income' && 'text-primary')}
      >
        {item.kind === 'income' ? '+' : ''}
        {money(item.amountCents, true)}
      </Text>
      <Chevron />
    </RowLink>
  );
}
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const { colors, reducedMotion } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const tabWidth = options.length ? Math.max(0, width - 8) / options.length : 0;
  const offset = useMotionValue(index * tabWidth, 140);
  const previousWidth = useRef(width);
  useEffect(() => {
    if (width !== previousWidth.current) {
      offset.stopAnimation();
      offset.setValue(index * tabWidth);
      previousWidth.current = width;
    }
  }, [width, index, tabWidth, offset]);
  return (
    <View
      className="relative flex-row rounded-[14px] bg-secondary p-1"
      role="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <MotionSurface
          pointerEvents="none"
          className="absolute bottom-1 top-1 rounded-[11px] shadow-sm shadow-black/5"
          style={{
            left: 4,
            width: tabWidth,
            backgroundColor: colors.card,
            transform: [{ translateX: reducedMotion ? index * tabWidth : offset }],
          }}
        />
      )}
      {options.map((option) => (
        <MotionPressable
          key={option.value}
          role="tab"
          accessibilityState={{ selected: option.value === value }}
          aria-selected={option.value === value}
          onPress={() => onChange(option.value)}
          className={cn(
            'min-h-11 flex-1 items-center justify-center rounded-[11px] px-2 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
            !width && option.value === value && 'bg-card',
          )}
        >
          <Text
            className={cn(
              'text-sm',
              option.value === value ? 'font-semibold' : 'text-muted-foreground',
            )}
          >
            {option.label}
          </Text>
        </MotionPressable>
      ))}
    </View>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return <Text className="px-1 text-xs leading-5 text-muted-foreground">{children}</Text>;
}
