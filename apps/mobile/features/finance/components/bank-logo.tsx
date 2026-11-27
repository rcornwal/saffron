import { Image, View, type ImageSourcePropType } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import type { ConnectedBank } from '../domain/types';

const logos: Record<string, ImageSourcePropType> = {
  chase: require('@/assets/brands/chase.jpg'),
  ally: require('@/assets/brands/ally.png'),
};

export function BankLogo({ bank }: { bank: ConnectedBank }) {
  const { colors } = useTheme();
  const source = logos[bank.id];
  return (
    <View className="h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/40 bg-white">
      {source ? (
        <Image
          source={source}
          accessibilityLabel={`${bank.name} logo`}
          resizeMode="contain"
          style={{ width: 44, height: 44 }}
        />
      ) : (
        <Icon name="bank" size={24} color={colors.primary} />
      )}
    </View>
  );
}
