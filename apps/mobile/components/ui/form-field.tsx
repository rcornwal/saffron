import { TextInput, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
export function FormField({
  label,
  accessibilityLabel,
  value,
  onChange,
  numeric = false,
  currency = false,
  placeholder,
  hint,
  onSubmitEditing,
  autoCapitalize,
  autoCorrect,
}: {
  label: string;
  accessibilityLabel?: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
  currency?: boolean;
  placeholder?: string;
  hint?: string;
  onSubmitEditing?: () => void;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
}) {
  const theme = useTheme();
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium">{label}</Text>
      <View className="relative">
        {currency && (
          <View
            pointerEvents="none"
            aria-hidden
            className="absolute inset-y-0 left-4 justify-center"
          >
            <Text className="text-[15px] text-muted-foreground">$</Text>
          </View>
        )}
        <TextInput
          accessibilityLabel={accessibilityLabel ?? label}
          onSubmitEditing={onSubmitEditing}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          value={value}
          onChangeText={(next) => {
            if (!currency || /^\d*(?:\.\d{0,2})?$/.test(next)) onChange(next);
          }}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.muted}
          inputMode={numeric || currency ? 'decimal' : 'text'}
          maxLength={numeric ? 14 : 60}
          className={cn(
            'min-h-12 rounded-xl border border-border bg-card px-4 text-base text-foreground web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
            currency && 'pl-9',
          )}
        />
      </View>
      {hint ? <Text className="text-xs leading-5 text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}
