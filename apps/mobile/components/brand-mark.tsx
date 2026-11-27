import { Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cn } from '@/lib/utils';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View
      className={cn(
        'items-center justify-center bg-action',
        compact ? 'h-8 w-8 rounded-[10px]' : 'h-16 w-16 rounded-[20px]',
      )}
      accessible={false}
      aria-hidden
    >
      <Svg
        width={compact ? 22 : 42}
        height={compact ? 22 : 42}
        viewBox="0 0 32 32"
        {...(Platform.OS === 'web'
          ? { 'aria-hidden': true, focusable: false }
          : { accessible: false })}
      >
        <Path d="M16 26C8 25 4 18 5 10c8 1 13 7 11 16Z" fill="white" opacity={0.65} />
        <Path d="M16 26c8-1 12-8 11-16-8 1-13 7-11 16Z" fill="white" opacity={0.8} />
        <Path d="M16 25C9 20 10 10 16 5c6 5 7 15 0 20Z" fill="white" />
      </Svg>
    </View>
  );
}
