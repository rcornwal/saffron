import { KeyboardProvider, KeyboardViewport } from '@/components/keyboard/keyboard-provider';
import '../global.css';
import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/components/theme/theme-provider';
import { AuthProvider, useAuth } from '@/components/auth-provider';

function AuthNavigator() {
  const { isDark, colors } = useTheme();
  const { user, loading } = useAuth();
  if (loading)
    return (
      <View
        className="flex-1 items-center justify-center gap-4 bg-background"
        accessibilityLiveRegion="polite"
      >
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
      </View>
    );
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <KeyboardProvider>
      <KeyboardViewport>
        <SafeAreaProvider>
          <ThemeProvider>
            <AuthProvider>
              <AuthNavigator />
            </AuthProvider>
            <PortalHost />
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardViewport>
    </KeyboardProvider>
  );
}
