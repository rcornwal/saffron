import { ReviewFlowProvider, ReviewEntryGate } from '@/features/finance/review-flow-provider';
import { Stack } from 'expo-router';
import { AppShell } from '@/components/layout/app-shell';
import { useTheme } from '@/components/theme/theme-provider';
import { FinanceProvider } from '@/features/finance/finance-provider';
export default function AppLayout() {
  const { isDark, reducedMotion } = useTheme();
  return (
    <FinanceProvider>
      <ReviewFlowProvider>
        <AppShell>
          <ReviewEntryGate />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: reducedMotion ? 'none' : 'fade',
              animationDuration: 160,
              contentStyle: { backgroundColor: isDark ? '#101014' : '#f7f7f9' },
            }}
          />
        </AppShell>
      </ReviewFlowProvider>
    </FinanceProvider>
  );
}
