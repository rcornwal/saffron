import { SwipeReviewCard, type SwipeOrigin } from '../components/swipe-review-card';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { KeyboardScrollView } from '@/components/keyboard/keyboard-scroll-view';
import { BrandMark } from '@/components/brand-mark';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { MotionSurface } from '@/components/ui/motion-surface';
import { useTheme } from '@/components/theme/theme-provider';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { useReviewFlow } from '../review-flow-provider';
import { reviewSelection } from '../domain/review';
import type { ReviewTransaction } from '../domain/types';
import { ReviewCard } from '../components/review-card';
export default function ReviewScreen() {
  const { data, updateReview } = useFinance();
  const flow = useReviewFlow();
  const router = useRouter();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const current = data.pendingReview?.[0];
  const next = data.pendingReview?.[1];
  const swipeThreshold = Math.min(108, width * 0.25);
  const remaining = data.pendingReview?.length ?? 0;
  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;
  const [outgoing, setOutgoing] = useState<{
    item: ReviewTransaction;
    action: 'accept' | 'edit';
    origin: SwipeOrigin;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const exit = useRef(new Animated.Value(0)).current;
  const dragX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!outgoing) return;
    const finish = () => {
      busy.current = false;
      setOutgoing(null);
      exit.setValue(0);
      if (outgoing.action === 'edit') {
        router.push(routes.editReview(outgoing.item.id));
        return;
      }
      if (!remainingRef.current) {
        flow.defer();
        router.replace(routes.budget);
      }
    };
    if (theme.reducedMotion) {
      finish();
      return;
    }
    const animation = Animated.timing(exit, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [outgoing, exit, theme.reducedMotion]);
  const promotionStart = outgoing ? Math.min(1, Math.abs(outgoing.origin.x) / swipeThreshold) : 0;
  function accept(origin: SwipeOrigin = { x: 0, y: 0 }) {
    if (!current || busy.current) return;
    busy.current = true;
    const message = updateReview({
      type: 'accept-review',
      id: current.id,
      classification: reviewSelection(current),
    });
    setError(message);
    if (message) {
      busy.current = false;
      return;
    }
    flow.clearEdit(current.id);
    setOutgoing({ item: current, action: 'accept', origin });
  }
  function edit(origin?: SwipeOrigin) {
    if (!current || busy.current) return;
    if (!origin || theme.reducedMotion) {
      router.push(routes.editReview(current.id));
      return;
    }
    busy.current = true;
    setOutgoing({ item: current, action: 'edit', origin });
  }
  function later() {
    if (busy.current) return;
    flow.defer();
    router.replace(routes.budget);
  }
  return (
    <View className="flex-1 bg-background">
      <View className="mx-auto w-full max-w-xl flex-row items-center gap-3 px-5 py-5 sm:px-8">
        <BrandMark compact />
        <Text className="text-lg font-semibold">Saffron</Text>
      </View>
      <KeyboardScrollView contentContainerClassName="grow justify-center px-5 pb-8 sm:px-8">
        <View className="mx-auto w-full max-w-md gap-6">
          <View className="gap-2">
            <Text variant="h1" className="text-[30px] font-semibold">
              Review transactions
            </Text>
            <Text className="text-sm text-muted-foreground" accessibilityLiveRegion="polite">
              {remaining
                ? `${remaining} pending`
                : outgoing
                  ? 'Finishing review…'
                  : 'No transactions to review.'}
            </Text>
          </View>
          {current || outgoing ? (
            <View className="relative mb-6">
              {remaining > 2 && (
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  aria-hidden
                  className="absolute inset-x-5 -bottom-6 top-6 rounded-[28px] border border-border bg-secondary"
                  style={{ transform: [{ rotate: '-2deg' }] }}
                />
              )}
              {next && (
                <MotionSurface
                  testID="review-card-next"
                  ref={(node) => {
                    if (Platform.OS === 'web' && node)
                      (node as unknown as HTMLElement).inert = true;
                  }}
                  pointerEvents="none"
                  accessibilityElementsHidden
                  aria-hidden
                  importantForAccessibility="no-hide-descendants"
                  className="absolute inset-x-0 top-0"
                  style={{
                    transform: [
                      {
                        translateY: theme.reducedMotion
                          ? 12
                          : dragX.interpolate({
                              inputRange: [-swipeThreshold, 0, swipeThreshold],
                              outputRange: [6, 12, 6],
                              extrapolate: 'clamp',
                            }),
                      },
                      {
                        scale: theme.reducedMotion
                          ? 0.96
                          : dragX.interpolate({
                              inputRange: [-swipeThreshold, 0, swipeThreshold],
                              outputRange: [0.98, 0.96, 0.98],
                              extrapolate: 'clamp',
                            }),
                      },
                    ],
                  }}
                >
                  <ReviewCard item={next} onAccept={() => {}} onEdit={() => {}} />
                </MotionSurface>
              )}
              {current ? (
                <MotionSurface
                  key={current.id}
                  testID="review-card-front"
                  style={{
                    opacity: outgoing?.action === 'edit' ? 0 : 1,
                    transform:
                      outgoing?.action === 'accept' && !theme.reducedMotion
                        ? [
                            {
                              translateY: exit.interpolate({
                                inputRange: [0, 1],
                                outputRange: [12 - promotionStart * 6, 0],
                              }),
                            },
                            {
                              scale: exit.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.96 + promotionStart * 0.02, 1],
                              }),
                            },
                          ]
                        : [],
                  }}
                >
                  <SwipeReviewCard
                    item={current}
                    dragX={dragX}
                    disabled={!!outgoing}
                    onAccept={accept}
                    onEdit={edit}
                  />
                </MotionSurface>
              ) : (
                <View className="min-h-[480px]" />
              )}
              {outgoing && (
                <MotionSurface
                  testID="review-card-outgoing"
                  pointerEvents="none"
                  aria-hidden
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  className="absolute inset-x-0 top-0"
                  style={{
                    opacity: exit.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
                    transform: [
                      {
                        translateX: exit.interpolate({
                          inputRange: [0, 1],
                          outputRange: [
                            outgoing.origin.x,
                            (outgoing.action === 'edit' ? -1 : 1) * (width + 80),
                          ],
                        }),
                      },
                      { translateY: outgoing.origin.y },
                      {
                        rotate: exit.interpolate({
                          inputRange: [0, 1],
                          outputRange: [
                            `${(outgoing.origin.x / width) * 8}deg`,
                            outgoing.action === 'edit' ? '-9deg' : '9deg',
                          ],
                        }),
                      },
                    ],
                  }}
                >
                  <ReviewCard item={outgoing.item} disabled onAccept={() => {}} onEdit={() => {}} />
                </MotionSurface>
              )}
            </View>
          ) : (
            <View className="gap-5 py-8">
              <Icon name="check" size={32} color={theme.colors.primary} />
              <Button onPress={later}>
                <Text>Continue to app</Text>
              </Button>
            </View>
          )}
          {error && (
            <Text role="alert" className="text-sm text-destructive">
              {error}
            </Text>
          )}
          {!!remaining && (
            <View className="items-center gap-1">
              <Button variant="ghost" className="self-center" disabled={!!outgoing} onPress={later}>
                <Text className="text-sm font-normal text-muted-foreground">Review later</Text>
              </Button>
            </View>
          )}
        </View>
      </KeyboardScrollView>
    </View>
  );
}
