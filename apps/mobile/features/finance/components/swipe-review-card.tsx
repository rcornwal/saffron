import { useEffect, useRef } from 'react';
import { Animated, Easing, PanResponder, Platform, useWindowDimensions } from 'react-native';
import { MotionSurface } from '@/components/ui/motion-surface';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import type { ReviewTransaction } from '../domain/types';
import { ReviewCard } from './review-card';
export interface SwipeOrigin {
  x: number;
  y: number;
}
export function SwipeReviewCard({
  item,
  dragX: x,
  disabled,
  onAccept,
  onEdit,
}: {
  item: ReviewTransaction;
  dragX: Animated.Value;
  disabled: boolean;
  onAccept: (origin?: SwipeOrigin) => void;
  onEdit: (origin?: SwipeOrigin) => void;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const y = useRef(new Animated.Value(0)).current;
  const pickerOpen = useRef(false);
  const latest = useRef({ disabled, onAccept, onEdit, width, reduced: theme.reducedMotion });
  latest.current = { disabled, onAccept, onEdit, width, reduced: theme.reducedMotion };
  function reset() {
    Animated.parallel([
      Animated.timing(x, {
        toValue: 0,
        duration: latest.current.reduced ? 0 : 130,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(y, {
        toValue: 0,
        duration: latest.current.reduced ? 0 : 130,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        !latest.current.disabled &&
        !pickerOpen.current &&
        Math.abs(gesture.dx) > 12 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.35,
      onPanResponderGrant: () => {
        x.stopAnimation();
        y.stopAnimation();
      },
      onPanResponderMove: (_event, gesture) => {
        x.setValue(gesture.dx);
        y.setValue(Math.max(-28, Math.min(28, gesture.dy * 0.12)));
      },
      onPanResponderRelease: (_event, gesture) => {
        const threshold = Math.min(108, latest.current.width * 0.25);
        const origin = { x: gesture.dx, y: Math.max(-28, Math.min(28, gesture.dy * 0.12)) };
        if (gesture.dx > threshold || (gesture.dx > 32 && gesture.vx > 0.8)) {
          latest.current.onAccept(origin);
          reset();
        } else if (gesture.dx < -threshold || (gesture.dx < -32 && gesture.vx < -0.8)) {
          latest.current.onEdit(origin);
          reset();
        } else reset();
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;
  useEffect(() => {
    if (disabled) {
      x.setValue(0);
      y.setValue(0);
    }
  }, [disabled, x, y]);
  const threshold = Math.min(108, width * 0.25);
  return (
    <MotionSurface
      {...pan.panHandlers}
      className="relative web:touch-pan-y"
      style={{
        transform: [
          { translateX: x },
          { translateY: theme.reducedMotion ? 0 : y },
          {
            rotate: theme.reducedMotion
              ? '0deg'
              : x.interpolate({
                  inputRange: [-width, 0, width],
                  outputRange: ['-8deg', '0deg', '8deg'],
                  extrapolate: 'clamp',
                }),
          },
        ],
      }}
    >
      <ReviewCard
        item={item}
        disabled={disabled}
        onAccept={() => onAccept()}
        onEdit={() => onEdit()}
        onPickerOpenChange={(open) => {
          pickerOpen.current = open;
        }}
      />
      <MotionSurface
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        className="absolute right-5 top-5 rounded-xl bg-action px-4 py-2"
        style={{
          opacity: x.interpolate({
            inputRange: [0, 24, threshold],
            outputRange: [0, 0, 1],
            extrapolate: 'clamp',
          }),
        }}
      >
        <Text className="text-sm font-semibold text-white">Accept</Text>
      </MotionSurface>
      <MotionSurface
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        className="absolute left-5 top-5 rounded-xl bg-action px-4 py-2"
        style={{
          opacity: x.interpolate({
            inputRange: [-threshold, -24, 0],
            outputRange: [1, 0, 0],
            extrapolate: 'clamp',
          }),
        }}
      >
        <Text className="text-sm font-semibold text-white">Edit</Text>
      </MotionSurface>
    </MotionSurface>
  );
}
