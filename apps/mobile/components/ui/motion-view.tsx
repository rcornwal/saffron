import { useEffect, useRef, type PropsWithChildren } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { useTheme } from '@/components/theme/theme-provider';

export function MotionView({
  children,
  className,
  subtle = false,
}: PropsWithChildren<{ className?: string; subtle?: boolean }>) {
  const { reducedMotion } = useTheme();
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: subtle ? 130 : 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reducedMotion, subtle]);
  return (
    <Animated.View
      style={{
        opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [subtle ? 0.7 : 0, 1] }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [subtle ? 3 : 6, 0],
            }),
          },
        ],
      }}
    >
      <View className={className}>{children}</View>
    </Animated.View>
  );
}
