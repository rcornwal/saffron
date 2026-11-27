import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Keyboard, Platform, ScrollView, TextInput, type ScrollViewProps } from 'react-native';

export const KeyboardScrollView = forwardRef<ScrollView, ScrollViewProps>(
  function KeyboardScrollView({ onFocus, onLayout, ...props }, ref) {
    const scroll = useRef<ScrollView>(null);
    const focused = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput> | null>(null);
    const frame = useRef(0);
    useImperativeHandle(ref, () => scroll.current!);
    function reveal() {
      if (Platform.OS === 'web') return;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const input = TextInput.State.currentlyFocusedInput();
        if (input && input === focused.current)
          scroll.current?.scrollResponderScrollNativeHandleToKeyboard(input, 16, true);
      });
    }
    useEffect(() => {
      if (Platform.OS === 'web') return;
      const subscription = Keyboard.addListener('keyboardDidShow', reveal);
      return () => {
        subscription.remove();
        cancelAnimationFrame(frame.current);
      };
    }, []);
    return (
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={
          Platform.OS === 'ios' ? 'interactive' : Platform.OS === 'web' ? 'none' : 'on-drag'
        }
        onFocus={(event) => {
          if (Platform.OS !== 'web') {
            focused.current = TextInput.State.currentlyFocusedInput();
            reveal();
          }
          onFocus?.(event);
        }}
        onLayout={(event) => {
          if (Platform.OS !== 'web' && Keyboard.isVisible()) reveal();
          onLayout?.(event);
        }}
        {...props}
      />
    );
  },
);
