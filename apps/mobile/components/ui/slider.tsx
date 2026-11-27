import { useRef } from 'react';
import { View } from 'react-native';
import type { SliderProps } from './slider.types';
export function Slider({ label, value, max, onChange, valueText }: SliderProps) {
  const track = useRef<View>(null);
  function change(pageX: number) {
    track.current?.measureInWindow((x, _y, width) => {
      if (width && max > 0)
        onChange(Math.round(Math.max(0, Math.min(1, (pageX - x) / width)) * max));
    });
  }
  return (
    <View
      ref={track}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value, text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        onChange(
          Math.max(0, Math.min(max, value + (nativeEvent.actionName === 'increment' ? 1 : -1))),
        )
      }
      onStartShouldSetResponder={() => max > 0}
      onMoveShouldSetResponder={() => max > 0}
      onResponderGrant={(e) => change(e.nativeEvent.pageX)}
      onResponderMove={(e) => change(e.nativeEvent.pageX)}
      className="h-11 justify-center"
    >
      <View className="h-1.5 rounded-full bg-secondary">
        <View
          className="h-full rounded-full bg-primary"
          style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }}
        />
        <View
          className="absolute -top-2 h-5 w-5 rounded-full bg-primary"
          style={{
            left: `${max > 0 ? (value / max) * 100 : 0}%`,
            transform: [{ translateX: -10 }],
          }}
        />
      </View>
    </View>
  );
}
