import { MotionPressable } from './motion-pressable';
import { View } from 'react-native';
import { useTheme } from '@/components/theme/theme-provider';
import { COLOR_NAMES, type ColorName } from '@/lib/palette';
import { Icon } from './icon';

export function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ColorName;
  onChange: (color: ColorName) => void;
}) {
  const theme = useTheme();
  return (
    <View role="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
      {COLOR_NAMES.map((color) => (
        <MotionPressable
          key={color}
          role="radio"
          accessibilityLabel={color[0]!.toUpperCase() + color.slice(1)}
          accessibilityState={{ checked: value === color }}
          aria-checked={value === color}
          onPress={() => onChange(color)}
          className="h-12 w-12 items-center justify-center rounded-full border-2 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
          style={{ borderColor: value === color ? theme.tones[color] : 'transparent' }}
        >
          <View
            className="h-9 w-9 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.solidTones[color] }}
          >
            {value === color && <Icon name="check" size={19} color="#ffffff" />}
          </View>
        </MotionPressable>
      ))}
    </View>
  );
}
