import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './button';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { MotionPressable } from './motion-pressable';
import { Text } from './text';
import { cn } from '@/lib/utils';
import type { DateFieldProps } from './date-field.types';

const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
function dateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return dateValue(date) === value ? date : null;
}
export function DateField({ label, value, onChange }: DateFieldProps) {
  const selected = parseDate(value);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => selected ?? new Date());
  const today = dateValue(new Date());
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const rows = Math.ceil((first.getDay() + days) / 7);
  function select(next: string) {
    onChange(next);
    setOpen(false);
  }
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium">{label}</Text>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={selected ? dateLabel.format(selected) : 'Choose a date'}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setMonth(selected ?? new Date());
          setOpen(true);
        }}
        className="min-h-12 flex-row items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
      >
        <Text className={cn('text-base', !selected && 'text-muted-foreground')}>
          {selected ? dateLabel.format(selected) : 'Choose a date'}
        </Text>
        <Icon name="calendar" size={20} />
      </MotionPressable>
      <Dialog visible={open} title={label} onClose={() => setOpen(false)}>
        <View className="gap-4">
          <View className="flex-row items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Previous month"
              onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            >
              <Icon name="back" size={20} />
            </Button>
            <Text aria-live="polite" className="text-base font-semibold">
              {monthLabel.format(month)}
            </Text>
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Next month"
              onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            >
              <Icon name="chevron" size={20} />
            </Button>
          </View>
          <View className="-mx-2 gap-1">
            <View className="flex-row" aria-hidden>
              {weekdays.map((day, index) => (
                <View key={index} className="flex-1 items-center py-2">
                  <Text className="text-xs font-medium text-muted-foreground">{day}</Text>
                </View>
              ))}
            </View>
            {Array.from({ length: rows }, (_, row) => (
              <View key={row} className="flex-row">
                {Array.from({ length: 7 }, (_, column) => {
                  const day = row * 7 + column - first.getDay() + 1;
                  if (day < 1 || day > days) return <View key={column} className="flex-1" />;
                  const date = new Date(month.getFullYear(), month.getMonth(), day);
                  const next = dateValue(date);
                  const isSelected = next === value;
                  return (
                    <MotionPressable
                      key={column}
                      accessibilityRole="button"
                      accessibilityLabel={dateLabel.format(date)}
                      accessibilityState={{ selected: isSelected }}
                      aria-pressed={isSelected}
                      onPress={() => select(next)}
                      className={cn(
                        'min-h-12 flex-1 items-center justify-center rounded-xl web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
                        isSelected ? 'bg-action' : 'active:bg-secondary web:hover:bg-secondary',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-base',
                          isSelected && 'font-semibold text-white',
                          !isSelected && next === today && 'font-semibold text-primary',
                        )}
                      >
                        {day}
                      </Text>
                    </MotionPressable>
                  );
                })}
              </View>
            ))}
          </View>
          <View className="flex-row items-center justify-between border-t border-border pt-3">
            <Button variant="ghost" onPress={() => select('')}>
              <Text>Clear</Text>
            </Button>
            <Button variant="outline" onPress={() => select(today)}>
              <Text>Today</Text>
            </Button>
          </View>
        </View>
      </Dialog>
    </View>
  );
}
