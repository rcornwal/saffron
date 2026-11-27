import { MotionPressable } from '@/components/ui/motion-pressable';
import { KeyboardViewport, useKeyboard } from '@/components/keyboard/keyboard-provider';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import type { Role } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';
import { usePopupTransition } from '@/components/ui/use-popup-transition';
import type { Tone } from '../domain/types';

export type CategoryPickerOption = {
  value: string;
  label: string;
  icon: string;
  tone: Tone;
  description?: string;
  selectedLabel?: string;
  accessibilityLabel?: string;
  depth?: 0 | 1;
};

export function CategoryPicker({
  value,
  onChange,
  options,
  label,
  triggerLabel,
  disabled = false,
  placeholder = 'Choose a category',
  onOpenChange,
  supportingText,
}: {
  value: string;
  onChange: (id: string) => void;
  options: CategoryPickerOption[];
  label: string;
  triggerLabel?: string;
  disabled?: boolean;
  placeholder?: string;
  onOpenChange?: (open: boolean) => void;
  supportingText?: string;
}) {
  const theme = useTheme();
  const windowSize = useWindowDimensions();
  const { viewport } = useKeyboard();
  const viewportHeight = Platform.OS === 'web' && viewport ? viewport.height : windowSize.height;
  const viewportWidth = Platform.OS === 'web' && viewport ? viewport.width : windowSize.width;
  const viewportTop = Platform.OS === 'web' ? (viewport?.top ?? 0) : 0;
  const viewportLeft = Platform.OS === 'web' ? (viewport?.left ?? 0) : 0;
  const trigger = useRef<View>(null);
  const items = useRef<Record<string, View | null>>({});
  const [open, setOpen] = useState(false);
  const popup = usePopupTransition(open);
  const [moreBelow, setMoreBelow] = useState(false);
  const scrollMetrics = useRef({ content: 0, viewport: 0, offset: 0 });
  function updateScrollMetrics(update: Partial<typeof scrollMetrics.current>) {
    const metrics = Object.assign(scrollMetrics.current, update);
    setMoreBelow(metrics.viewport > 0 && metrics.content - metrics.viewport - metrics.offset > 2);
  }
  const [focused, setFocused] = useState(0);
  const focusedIndex = useRef(0);
  function focusOption(index: number) {
    focusedIndex.current = index;
    setFocused(index);
  }
  const [position, setPosition] = useState({ top: 0, left: 16, width: 300, maxHeight: 360 });
  function close() {
    onOpenChange?.(false);
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  function choose(id: string) {
    onChange(id);
    close();
  }
  function place() {
    trigger.current?.measureInWindow((windowX, windowY, _width, height) => {
      const x = windowX - viewportLeft;
      const y = windowY - viewportTop;
      const width = Math.min(340, viewportWidth - 32);
      const desiredHeight = Math.min(options.length * 56 + 32, 360);
      const below = viewportHeight - y - height - 16;
      const top =
        below >= Math.min(desiredHeight, 160)
          ? y + height + 8
          : Math.max(16, Math.min(y - desiredHeight - 8, viewportHeight - 176));
      setPosition({
        top,
        left: Math.max(16, Math.min(x, viewportWidth - width - 16)),
        width,
        maxHeight: Math.max(56, Math.min(desiredHeight, viewportHeight - top - 16)),
      });
    });
  }
  function show() {
    Keyboard.dismiss();
    place();
    focusOption(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    scrollMetrics.current = { content: 0, viewport: 0, offset: 0 };
    setMoreBelow(false);
    onOpenChange?.(true);
    setOpen(true);
  }
  useEffect(() => {
    if (open) place();
  }, [open, viewportHeight, viewportWidth, viewportTop, viewportLeft, options.length]);
  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() =>
        items.current[options[focusedIndex.current]?.value ?? '']?.focus(),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [open, focused, options]);
  useLayoutEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const keydown = (event: KeyboardEvent) => {
      if (['Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') close();
        else if (event.key === 'ArrowDown')
          focusOption((focusedIndex.current + 1) % options.length);
        else if (event.key === 'ArrowUp')
          focusOption((focusedIndex.current - 1 + options.length) % options.length);
        else if (event.key === 'Home') focusOption(0);
        else if (event.key === 'End') focusOption(options.length - 1);
        else choose(options[focusedIndex.current]!.value);
      }
    };
    window.addEventListener('keydown', keydown, true);
    return () => window.removeEventListener('keydown', keydown, true);
  });
  const selected = options.find((option) => option.value === value);
  return (
    <>
      <MotionPressable
        ref={trigger}
        role="button"
        accessibilityLabel={triggerLabel ?? label}
        disabled={disabled}
        accessibilityState={{ expanded: open, disabled }}
        aria-haspopup="listbox"
        aria-expanded={open}
        onPress={show}
        className={cn(
          'min-h-11 max-w-full self-start justify-center rounded-md active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
          disabled && 'opacity-50',
        )}
      >
        <View
          className={cn('relative min-w-0 flex-row items-center gap-1', !supportingText && 'pb-2')}
        >
          <Text
            numberOfLines={1}
            className="shrink text-sm font-bold text-primary"
            style={supportingText ? undefined : { transform: [{ translateY: 4 }] }}
          >
            {selected?.selectedLabel ?? selected?.label ?? placeholder}
          </Text>
          <View style={supportingText ? undefined : { transform: [{ translateY: 4 }] }}>
            <Icon name="chevron-down" size={14} color={theme.colors.primary} strokeWidth={2.5} />
          </View>
        </View>
        {supportingText ? (
          <Text className="mt-1 text-xs text-muted-foreground">{supportingText}</Text>
        ) : null}
      </MotionPressable>
      <Modal visible={popup.mounted} transparent animationType="none" onRequestClose={close}>
        <KeyboardViewport>
          <Animated.View style={{ flex: 1, opacity: popup.progress }}>
            <View className="flex-1" style={theme.variables}>
              <MotionPressable
                role="button"
                pressScale={1}
                accessibilityLabel="Close category picker"
                onPress={close}
                className="absolute inset-0 bg-black/5"
              />
              <View
                style={{ position: 'absolute', ...position }}
                className="overflow-hidden rounded-[20px] border border-border/70 bg-card shadow-xl shadow-black/10"
              >
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  contentContainerClassName="p-2 pb-6"
                  style={{ maxHeight: position.maxHeight }}
                  onLayout={({ nativeEvent }) =>
                    updateScrollMetrics({ viewport: nativeEvent.layout.height })
                  }
                  onContentSizeChange={(_width, height) => updateScrollMetrics({ content: height })}
                  onScroll={({ nativeEvent }) =>
                    updateScrollMetrics({
                      content: nativeEvent.contentSize.height,
                      viewport: nativeEvent.layoutMeasurement.height,
                      offset: nativeEvent.contentOffset.y,
                    })
                  }
                  scrollEventThrottle={16}
                >
                  <View
                    role={Platform.OS === 'web' ? ('listbox' as Role) : 'list'}
                    accessibilityLabel={label}
                  >
                    {options.map((option, index) => (
                      <MotionPressable
                        key={option.value}
                        ref={(ref) => {
                          items.current[option.value] = ref;
                        }}
                        role="option"
                        accessibilityLabel={option.accessibilityLabel ?? option.label}
                        accessibilityState={{ selected: option.value === value }}
                        tabIndex={focused === index ? 0 : -1}
                        onPress={() => choose(option.value)}
                        onFocus={() => focusOption(index)}
                        className={cn(
                          'min-h-14 flex-row items-center gap-3 rounded-[14px] px-3 py-2 active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring',
                          option.value === value && 'bg-action',
                          option.depth === 1 && 'ml-6',
                        )}
                      >
                        <Icon
                          name={option.icon}
                          size={20}
                          color={option.value === value ? '#ffffff' : theme.tones[option.tone]}
                        />
                        <View className="min-w-0 flex-1 gap-1">
                          <Text
                            className={cn(
                              'text-sm font-medium',
                              option.value === value && 'text-white',
                            )}
                          >
                            {option.label}
                          </Text>
                          {option.description ? (
                            <Text
                              className={cn(
                                'text-xs',
                                option.value === value ? 'text-white' : 'text-muted-foreground',
                              )}
                            >
                              {option.description}
                            </Text>
                          ) : null}
                        </View>
                        {option.value === value && <Icon name="check" size={18} color="#ffffff" />}
                      </MotionPressable>
                    ))}
                  </View>
                </ScrollView>
                {moreBelow && (
                  <View
                    testID="category-picker-more-below"
                    pointerEvents="none"
                    aria-hidden
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    className="absolute inset-x-0 bottom-1 h-5 items-center justify-center bg-card"
                  >
                    <Icon name="chevron-down" size={18} color={theme.colors.foreground} />
                  </View>
                )}
              </View>
            </View>
          </Animated.View>
        </KeyboardViewport>
      </Modal>
    </>
  );
}
