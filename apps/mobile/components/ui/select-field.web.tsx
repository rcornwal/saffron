import { useTheme } from '@/components/theme/theme-provider';
import type { SelectFieldProps } from './select-field.types';

export function SelectField({
  label,
  value,
  options,
  onValueChange,
  disabled = false,
}: SelectFieldProps) {
  const theme = useTheme();
  return (
    <select
      className="saffron-field"
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onValueChange(event.target.value)}
      style={{
        width: '100%',
        minHeight: 48,
        padding: '12px 14px',
        borderRadius: 12,
        border: `1px solid ${theme.colors.border}`,
        color: theme.colors.foreground,
        backgroundColor: theme.colors.card,
        font: 'inherit',
        fontSize: 15,
        colorScheme: theme.isDark ? 'dark' : 'light',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
