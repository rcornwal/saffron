import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useTheme } from '@/components/theme/theme-provider';

// Start at the real value: only subsequent changes animate, never financial count-ups.
export function useMotionValue(value: number, duration = 160, native = true) {
  const { reducedMotion } = useTheme();
  const progress = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    progress.stopAnimation();
    if (reducedMotion) {
      progress.setValue(value);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native && Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress, value, duration, native, reducedMotion]);
  return progress;
}
