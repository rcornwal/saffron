import { Animated } from 'react-native';
import { cssInterop } from 'nativewind';

// Animated.View is a distinct component from View; register utility styles
// explicitly so positioning, dimensions and shape survive the animated wrapper.
export const MotionSurface = Animated.View;
cssInterop(MotionSurface, { className: 'style' });
