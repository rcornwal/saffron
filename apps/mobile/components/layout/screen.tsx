import { MotionPressable } from '@/components/ui/motion-pressable';
import { Icon } from '@/components/ui/icon';
import { KeyboardScrollView } from '@/components/keyboard/keyboard-scroll-view';
import { View, type ViewProps } from 'react-native';
import { Text } from '@/components/ui/text';
import { MotionView } from '@/components/ui/motion-view';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export function Screen({
  title,
  subtitle,
  action,
  onBack,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <KeyboardScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow"
      keyboardShouldPersistTaps="handled"
    >
      <MotionView className="mx-auto w-full max-w-5xl gap-6 px-5 pb-8 pt-7 sm:px-8 sm:pt-10">
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          {onBack && (
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              className="h-11 w-9 items-center justify-center rounded-xl active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
            >
              <Icon name="back" size={21} />
            </MotionPressable>
          )}
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h1" className="text-[30px] font-semibold leading-9 tracking-tight">
              {title}
            </Text>
            {subtitle && <Text className="text-sm text-muted-foreground">{subtitle}</Text>}
          </View>
          {action}
        </View>
        {children}
      </MotionView>
    </KeyboardScrollView>
  );
}
export function Section({
  title,
  action,
  children,
  className,
}: ViewProps & { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View className={cn('gap-3', className)}>
      <View className="min-h-11 flex-row items-center justify-between gap-3">
        <Text
          variant="h2"
          className="min-w-0 shrink text-[18px] font-semibold leading-6 tracking-tight"
        >
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}
