import { forwardRef, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  type PressableProps,
  type View,
} from 'react-native';
import { cssInterop } from 'nativewind';
import { useTheme } from '@/components/theme/theme-provider';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: 'style' });
type MotionPressableProps = PressableProps & { className?: string; pressScale?: number };

// Transform the control itself without wrappers, preserving layout, refs and link semantics.
export const MotionPressable = forwardRef<View, MotionPressableProps>(function MotionPressable(
  { pressScale = 0.985, onPressIn, onPressOut, style, disabled, onHoverIn, onHoverOut, ...props },
  ref,
) {
  const { reducedMotion } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (reducedMotion || disabled) {
      scale.stopAnimation();
      scale.setValue(1);
    }
    return () => scale.stopAnimation();
  }, [scale, reducedMotion, disabled]);
  const resolvedStyle = typeof style === 'function' ? style({ pressed, hovered }) : style;
  const transform = StyleSheet.flatten(resolvedStyle)?.transform;
  function animate(down: boolean) {
    setPressed(down);
    scale.stopAnimation();
    if (reducedMotion || disabled) {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, {
      toValue: down ? pressScale : 1,
      duration: down ? 65 : 110,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }
  return (
    <AnimatedPressable
      {...props}
      ref={ref}
      disabled={disabled}
      style={[
        resolvedStyle,
        !reducedMotion && {
          transform: [...(Array.isArray(transform) ? transform : []), { scale }],
        },
      ]}
      onHoverIn={(event) => {
        setHovered(true);
        onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        setHovered(false);
        onHoverOut?.(event);
      }}
      onPressIn={(event) => {
        animate(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animate(false);
        onPressOut?.(event);
      }}
    />
  );
});
