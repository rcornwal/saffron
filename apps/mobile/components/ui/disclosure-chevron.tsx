import { Animated } from 'react-native';
import { Icon } from './icon';
import { useMotionValue } from './use-motion-value';

export function DisclosureChevron({ expanded }: { expanded: boolean }) {
  const rotation = useMotionValue(expanded ? 1 : 0, 140);
  return (
    <Animated.View
      style={{
        transform: [
          { rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
        ],
      }}
    >
      <Icon name="chevron-down" size={16} />
    </Animated.View>
  );
}
