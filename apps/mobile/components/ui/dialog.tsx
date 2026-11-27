import { MotionSurface } from './motion-surface';
import { KeyboardViewport } from '@/components/keyboard/keyboard-provider';
import { KeyboardScrollView } from '@/components/keyboard/keyboard-scroll-view';
import { useEffect, useId, type ReactNode } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { useTheme } from '@/components/theme/theme-provider';
import { Text } from './text';
import { Icon } from './icon';
import { usePopupTransition } from './use-popup-transition';

export function Dialog({
  visible,
  title,
  description,
  children,
  onClose,
}: {
  visible: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const theme = useTheme();
  const popup = usePopupTransition(visible);
  const titleId = useId();
  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [visible, onClose]);
  return (
    <Modal visible={popup.mounted} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardViewport>
        <MotionSurface style={{ flex: 1, opacity: popup.progress }}>
          <View
            className="flex-1 items-center justify-center px-5 py-8"
            style={[theme.variables, { backgroundColor: '#00000060' }]}
          >
            <Pressable
              className="absolute inset-0"
              role="button"
              accessibilityLabel="Dismiss dialog"
              onPress={onClose}
            />
            <MotionSurface
              role="dialog"
              aria-modal
              aria-labelledby={titleId}
              style={
                theme.reducedMotion
                  ? undefined
                  : {
                      transform: [
                        {
                          translateY: popup.progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [6, 0],
                          }),
                        },
                        {
                          scale: popup.progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.985, 1],
                          }),
                        },
                      ],
                    }
              }
              className="max-h-[90%] w-full max-w-md overflow-hidden rounded-3xl border border-border/50 bg-card shadow-xl shadow-black/10"
            >
              <KeyboardScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="gap-5 p-6"
              >
                <View className="flex-row items-center justify-between gap-3">
                  <Text nativeID={titleId} variant="h3" className="flex-1 text-xl font-semibold">
                    {title}
                  </Text>
                  <Pressable
                    role="button"
                    accessibilityLabel="Close dialog"
                    onPress={onClose}
                    className="h-11 w-11 items-center justify-center rounded-full active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                  >
                    <Icon name="close" size={18} />
                  </Pressable>
                </View>
                {description && (
                  <Text className="text-sm leading-6 text-muted-foreground">{description}</Text>
                )}
                {children}
              </KeyboardScrollView>
            </MotionSurface>
          </View>
        </MotionSurface>
      </KeyboardViewport>
    </Modal>
  );
}
