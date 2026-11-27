import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import { useFinance } from '../finance-provider';
import { categoryPace } from '../domain/selectors';

export function CategoryPaceBadge({ id }: { id: string }) {
  const { data } = useFinance();
  const { solidTones } = useTheme();
  const status = categoryPace(data, id);
  if (!status) return null;
  return (
    <View
      className="self-start rounded-full px-2 py-1"
      style={{ backgroundColor: solidTones[status.tone] }}
    >
      <Text
        accessibilityLabel={`${status.label}: ${status.description}`}
        className="text-[10px] font-medium text-white"
      >
        {status.label}
      </Text>
    </View>
  );
}
