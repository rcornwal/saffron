import { useReviewPresentation } from '@/features/finance/review-flow-provider';
import { MotionPressable } from '@/components/ui/motion-pressable';
import { useKeyboard, KeyboardViewport } from '@/components/keyboard/keyboard-provider';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Modal, Platform, ScrollView, View } from 'react-native';
import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/brand-mark';
import { usePopupTransition } from '@/components/ui/use-popup-transition';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/components/theme/theme-provider';
import { routes } from '@/lib/navigation/routes';
import { cn } from '@/lib/utils';
import { useFinance } from '@/features/finance/finance-provider';

const tabs = [
  { label: 'Bills', icon: 'receipt', href: routes.bills, prefix: '/bills' },
  { label: 'Spending', icon: 'calendar', href: routes.spending, prefix: '/spending' },
  { label: 'Budget', icon: 'budget', href: routes.budget, prefix: '/budget' },
  { label: 'Savings', icon: 'sprout', href: routes.savings, prefix: '/savings' },
];
const menuItems = [
  { label: 'Pending transactions', icon: 'review', href: routes.review },
  { label: 'Transactions', icon: 'receipt', href: routes.transactions },
  { label: 'Income', icon: 'income', href: routes.income },
  { label: 'Accounts', icon: 'bank', href: routes.accounts },
  { label: 'Spending categories', icon: 'categories', href: routes.categories },
  { label: 'Household & settings', icon: 'settings', href: routes.settings },
  { label: 'Your profile', icon: 'user', href: routes.profile },
];
export function AppShell({ children }: { children: ReactNode }) {
  const { visible: keyboardVisible } = useKeyboard();
  const { fullScreen } = useReviewPresentation();
  const router = useRouter();
  const pathname = usePathname();
  const theme = useTheme();
  const { data } = useFinance();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTransition = usePopupTransition(menuOpen);
  useEffect(() => {
    if (!menuOpen || Platform.OS !== 'web') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [menuOpen]);

  const primary =
    tabs.some((tab) => pathname === tab.prefix) ||
    pathname === '/debt' ||
    pathname === '/subscriptions';
  const active =
    pathname.startsWith('/debt') || pathname.startsWith('/bills') || pathname === '/subscriptions'
      ? '/bills'
      : pathname.startsWith('/transaction')
        ? '/spending'
        : pathname === '/spendability'
          ? '/budget'
          : pathname;
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace(routes.budget);
  }
  function navigate(href: Href) {
    setMenuOpen(false);
    router.push(href);
  }
  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={keyboardVisible ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
    >
      {!fullScreen && (
        <View className="border-b border-border/50 bg-card">
          <View className="mx-auto min-h-[68px] w-full max-w-5xl flex-row items-center justify-between px-4 sm:px-7">
            <View className="flex-row items-center gap-1">
              {!primary && (
                <MotionPressable
                  role="button"
                  accessibilityLabel="Go back"
                  onPress={back}
                  className="h-11 w-9 items-center justify-center rounded-xl active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                >
                  <Icon name="back" size={21} />
                </MotionPressable>
              )}
              <Link href={routes.budget} asChild>
                <MotionPressable
                  accessibilityLabel="Saffron budget"
                  className="min-h-12 flex-row items-center gap-2.5 rounded-xl px-1 active:opacity-70 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                >
                  <BrandMark compact />
                  <Text className="text-[20px] font-semibold tracking-tight">Saffron</Text>
                </MotionPressable>
              </Link>
            </View>
            <View className="flex-row items-center gap-3">
              <View
                className="rounded-full px-2.5 py-1"
                style={{ backgroundColor: theme.solidTones.gray }}
              >
                <Text className="text-[11px] font-medium text-white">Demo data</Text>
              </View>
              <MotionPressable
                role="button"
                accessibilityLabel="Open menu"
                accessibilityState={{ expanded: menuOpen }}
                onPress={() => setMenuOpen(true)}
                className="h-11 w-11 items-center justify-center rounded-full active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
              >
                <Icon name="menu" />
              </MotionPressable>
            </View>
          </View>
        </View>
      )}
      <View key="content" className="flex-1">
        {children}
      </View>
      {!keyboardVisible && !fullScreen && (
        <View className="border-t border-border/50 bg-card">
          <View className="mx-auto w-full max-w-xl flex-row px-3 pb-1 pt-2">
            {tabs.map((tab) => {
              const selected = active.startsWith(tab.prefix);
              return (
                <Link key={tab.label} href={tab.href} asChild>
                  <MotionPressable
                    accessibilityLabel={tab.label}
                    accessibilityState={{ selected }}
                    className="min-h-[58px] flex-1 items-center justify-center gap-1 rounded-2xl active:bg-secondary web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                  >
                    <View
                      className={cn(
                        'h-7 w-14 items-center justify-center rounded-full',
                        selected && 'bg-action',
                      )}
                    >
                      <Icon
                        name={tab.icon}
                        size={21}
                        color={selected ? '#ffffff' : theme.colors.muted}
                      />
                    </View>
                    <Text
                      className={cn(
                        'text-[11px]',
                        selected ? 'font-semibold text-primary' : 'text-muted-foreground',
                      )}
                    >
                      {tab.label}
                    </Text>
                  </MotionPressable>
                </Link>
              );
            })}
          </View>
        </View>
      )}
      <Modal
        visible={menuTransition.mounted}
        transparent
        animationType="none"
        onRequestClose={() => setMenuOpen(false)}
      >
        <KeyboardViewport className="flex-1" style={theme.variables}>
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: '#00000040',
              opacity: menuTransition.progress,
            }}
          />
          <MotionPressable
            className="absolute inset-0"
            role="button"
            pressScale={1}
            accessibilityLabel="Dismiss menu"
            onPress={() => setMenuOpen(false)}
          />
          <Animated.View
            style={{
              height: '100%',
              width: '88%',
              maxWidth: 384,
              alignSelf: 'flex-end',
              transform: [
                {
                  translateX: menuTransition.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [384, 0],
                  }),
                },
              ],
            }}
          >
            <SafeAreaView
              className="flex-1 border-l border-border bg-card px-5"
              {...(Platform.OS === 'web'
                ? { 'aria-modal': true }
                : { accessibilityViewIsModal: true })}
            >
              <View className="flex-row items-center justify-between gap-3 pl-3 py-5">
                <Text variant="h3" className="min-w-0 flex-1 text-xl font-semibold">
                  {data.household.name}
                </Text>
                <MotionPressable
                  role="button"
                  accessibilityLabel="Close menu"
                  onPress={() => setMenuOpen(false)}
                  className="h-11 w-11 items-center justify-center rounded-full active:opacity-60 web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring"
                >
                  <Icon name="close" size={20} />
                </MotionPressable>
              </View>
              <ScrollView className="flex-1">
                {menuItems.map((item) => (
                  <MotionPressable
                    role="button"
                    key={item.label}
                    onPress={() => navigate(item.href)}
                    className="min-h-14 flex-row items-center gap-3 rounded-xl px-3 active:bg-secondary web:outline-none web:hover:bg-secondary web:focus-visible:ring-2 web:focus-visible:ring-ring"
                  >
                    <Icon name={item.icon} size={21} color={theme.colors.muted} />
                    <Text className="flex-1 text-[15px]">{item.label}</Text>
                    {item.href === routes.review && !!data.pendingReview?.length && (
                      <View className="min-w-6 items-center rounded-full bg-action px-2 py-1">
                        <Text className="text-xs font-medium text-white">
                          {data.pendingReview.length}
                        </Text>
                      </View>
                    )}
                    <Icon name="chevron" size={15} color={theme.colors.muted} />
                  </MotionPressable>
                ))}
              </ScrollView>
            </SafeAreaView>
          </Animated.View>
        </KeyboardViewport>
      </Modal>
    </SafeAreaView>
  );
}
