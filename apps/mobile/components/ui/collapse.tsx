import { useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { useTheme } from '@/components/theme/theme-provider';

export function Collapse({ expanded, children }: PropsWithChildren<{ expanded: boolean }>) {
  const { reducedMotion } = useTheme();
  const [mounted, setMounted] = useState(expanded);
  const [height, setHeight] = useState(0);
  const size = useRef(new Animated.Value(0)).current;
  const container = useRef<View>(null);
  const open = useRef(expanded);
  open.current = expanded;
  useLayoutEffect(() => {
    if (Platform.OS === 'web' && container.current)
      (container.current as unknown as HTMLElement).inert = !expanded;
  }, [expanded, mounted]);
  useEffect(() => {
    if (expanded) setMounted(true);
    size.stopAnimation();
    if (reducedMotion) {
      size.setValue(expanded ? height : 0);
      if (!expanded) setMounted(false);
      return;
    }
    const animation = Animated.timing(size, {
      toValue: expanded ? height : 0,
      duration: expanded ? 160 : 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished && !open.current) setMounted(false);
    });
    return () => animation.stop();
  }, [expanded, height, reducedMotion, size]);
  if (!expanded && !mounted) return null;
  return (
    <Animated.View
      ref={container}
      pointerEvents={expanded ? 'auto' : 'none'}
      aria-hidden={!expanded}
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      style={{ overflow: 'hidden', height: reducedMotion && expanded ? undefined : size }}
    >
      <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>{children}</View>
    </Animated.View>
  );
}
