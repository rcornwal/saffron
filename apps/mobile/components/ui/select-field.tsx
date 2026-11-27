import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Dialog } from './dialog';
import { Text } from './text';
import { Icon } from './icon';
import type { SelectFieldProps } from './select-field.types';

export function SelectField({
  label,
  value,
  options,
  onValueChange,
  disabled = false,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        role="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className="min-h-12 flex-row items-center justify-between gap-3 rounded-xl border border-border px-4"
      >
        <Text className="flex-1 text-sm">
          {options.find((option) => option.value === value)?.label}
        </Text>
        <Icon name="chevron" size={16} />
      </Pressable>
      <Dialog visible={open} title={label} onClose={() => setOpen(false)}>
        <View role="radiogroup">
          {options.map((option) => (
            <Pressable
              key={option.value}
              role="radio"
              accessibilityState={{ checked: option.value === value }}
              onPress={() => {
                onValueChange(option.value);
                setOpen(false);
              }}
              className="min-h-12 flex-row items-center gap-3 py-3"
            >
              <Text className="flex-1 text-sm">{option.label}</Text>
              {option.value === value && <Icon name="check" size={18} />}
            </Pressable>
          ))}
        </View>
      </Dialog>
    </>
  );
}
