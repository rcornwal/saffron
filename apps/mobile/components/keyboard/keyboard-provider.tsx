import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View, type ViewProps } from 'react-native';
import {
  isTextEntry,
  isWebKeyboardVisible,
  revealFocusedField,
  type WebViewport,
} from './web-keyboard';

type KeyboardState = { visible: boolean; viewport: WebViewport | null };
const KeyboardContext = createContext<KeyboardState>({ visible: false, viewport: null });
export function KeyboardProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<KeyboardState>({ visible: false, viewport: null });
  useEffect(() => {
    if (Platform.OS !== 'web') {
      const show = Keyboard.addListener(
        Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
        () => setState({ visible: true, viewport: null }),
      );
      const hide = Keyboard.addListener(
        Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
        () => setState({ visible: false, viewport: null }),
      );
      return () => {
        show.remove();
        hide.remove();
      };
    }
    const visual = window.visualViewport;
    let baselineHeight = window.innerHeight;
    let baselineWidth = window.innerWidth;
    let visible = false;
    let frame = 0;
    let focusTimer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      const viewport: WebViewport = {
        height: visual?.height ?? window.innerHeight,
        width: visual?.width ?? window.innerWidth,
        top: visual?.offsetTop ?? 0,
        left: visual?.offsetLeft ?? 0,
        scale: visual?.scale ?? 1,
      };
      if (
        Math.abs(window.innerWidth - baselineWidth) > 100 &&
        Math.abs(viewport.scale - 1) < 0.01
      ) {
        baselineHeight = window.innerHeight;
        baselineWidth = window.innerWidth;
      }
      visible = isWebKeyboardVisible({
        viewport,
        layoutHeight: window.innerHeight,
        baselineHeight,
        editing: isTextEntry(document.activeElement),
        wasVisible: visible,
        touch: navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches,
      });
      if (!visible && !isTextEntry(document.activeElement) && Math.abs(viewport.scale - 1) < 0.01)
        baselineHeight = window.innerHeight;
      setState({ visible, viewport });
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => revealFocusedField(viewport));
    };
    const focus = () => {
      update();
      clearTimeout(focusTimer);
      focusTimer = setTimeout(update, 150);
    };
    window.addEventListener('resize', update);
    visual?.addEventListener('resize', update);
    visual?.addEventListener('scroll', update);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', focus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(focusTimer);
      window.removeEventListener('resize', update);
      visual?.removeEventListener('resize', update);
      visual?.removeEventListener('scroll', update);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', focus);
    };
  }, []);
  return <KeyboardContext.Provider value={state}>{children}</KeyboardContext.Provider>;
}
export const useKeyboard = () => useContext(KeyboardContext);

// Native modals live in their own window, so both the app and each modal get a frame.
export function KeyboardViewport({ children, style, ...props }: ViewProps) {
  const { viewport } = useKeyboard();
  if (Platform.OS === 'web') {
    const bounds =
      viewport && Math.abs(viewport.scale - 1) < 0.01
        ? {
            position: 'fixed' as const,
            top: viewport.top,
            left: viewport.left,
            width: viewport.width,
            height: viewport.height,
          }
        : undefined;
    return (
      <View {...props} style={[{ flex: 1, minHeight: 0 }, bounds, style]}>
        {children}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView
      {...props}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS === 'ios'}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
