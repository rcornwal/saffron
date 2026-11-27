import { KeyboardScrollView } from '@/components/keyboard/keyboard-scroll-view';
import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AuthCapabilities, SignInProvider } from '@saffron/contracts';
import { BrandMark } from '@/components/brand-mark';
import { cn } from '@/lib/utils';
import { ProviderLogo } from '@/components/provider-logo';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { getAuthCapabilities } from '@/lib/api';
import { authClient } from '@/lib/auth-client';

export default function LoginScreen() {
  const { error: callbackError } = useLocalSearchParams<{ error?: string }>();
  const { unavailable, retry } = useAuth();
  const [capabilities, setCapabilities] = useState<AuthCapabilities | null>(null);
  const [configurationError, setConfigurationError] = useState(false);
  const [pending, setPending] = useState<SignInProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadCapabilities = useCallback(async () => {
    setConfigurationError(false);
    try {
      setCapabilities(await getAuthCapabilities());
    } catch {
      setConfigurationError(true);
    }
  }, []);
  useEffect(() => {
    void loadCapabilities();
  }, [loadCapabilities]);

  async function signIn(provider: SignInProvider) {
    if (Platform.OS !== 'web') return;
    setPending(provider);
    setError(null);
    try {
      const origin = window.location.origin;
      const result = await authClient.signIn.social({
        provider,
        callbackURL: `${origin}/home`,
        newUserCallbackURL: `${origin}/home`,
        errorCallbackURL: `${origin}/login`,
      });
      if (result.error) throw new Error('Sign-in failed');
    } catch {
      setError('We couldn’t sign you in. Please try again.');
    } finally {
      setPending(null);
    }
  }
  const noProviders = capabilities && !Object.values(capabilities.providers).some(Boolean);
  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardScrollView contentContainerClassName="grow justify-center px-5 py-10">
        <View className="mx-auto w-full max-w-[420px] rounded-[32px] border border-border/40 bg-card px-7 py-10 shadow-sm shadow-black/[0.025] sm:px-10 sm:py-12">
          <View className="mb-6 self-center">
            <BrandMark />
          </View>
          <Text
            variant="h1"
            className="text-center text-[30px] font-semibold tracking-tight text-foreground"
          >
            Saffron
          </Text>
          <Text className="mt-2 text-center text-[15px] text-muted-foreground">
            Sign in to your account
          </Text>
          <View className="mt-9 gap-3">
            {(['google', 'apple'] as const).map((provider) => (
              <Button
                key={provider}
                variant="outline"
                className={cn(
                  'relative min-h-[52px] w-full rounded-xl shadow-none',
                  provider === 'apple'
                    ? 'border-black bg-black active:bg-black/80 web:hover:bg-black/85'
                    : 'border-[#dadade] bg-white active:bg-[#f4f4f4] web:hover:bg-[#f4f4f4]',
                )}
                disabled={!!pending || !capabilities?.providers[provider] || Platform.OS !== 'web'}
                onPress={() => void signIn(provider)}
              >
                <View
                  className="absolute left-4"
                  accessible={false}
                  aria-hidden
                  pointerEvents="none"
                >
                  <ProviderLogo provider={provider} appleColor="#ffffff" />
                </View>
                <Text
                  className={cn(
                    'text-[15px] font-medium text-[#171717]',
                    provider === 'apple' &&
                      'text-white group-active:text-white web:group-hover:text-white',
                  )}
                >
                  {pending === provider
                    ? 'Connecting…'
                    : `Continue with ${provider === 'google' ? 'Google' : 'Apple'}`}
                </Text>
              </Button>
            ))}
          </View>
          {(error || callbackError) && (
            <Text
              role="alert"
              className="mt-5 rounded-xl bg-destructive/5 p-3 text-sm leading-5 text-destructive"
            >
              {error ?? 'Sign-in wasn’t completed. Please try again.'}
            </Text>
          )}
          {unavailable || configurationError ? (
            <View className="mt-4 gap-3" accessibilityLiveRegion="polite">
              <Text className="text-sm text-muted-foreground">Sign-in unavailable.</Text>
              <Button
                variant="ghost"
                className="min-h-12 self-center rounded-xl"
                onPress={() => {
                  retry();
                  void loadCapabilities();
                }}
              >
                <Text className="text-primary">Try again</Text>
              </Button>
            </View>
          ) : noProviders ? (
            <Text className="mt-4 text-center text-sm text-muted-foreground">
              Sign-in unavailable.
            </Text>
          ) : null}
          {Platform.OS !== 'web' && (
            <Text className="mt-4 text-sm text-muted-foreground">Sign in using your browser.</Text>
          )}
        </View>
      </KeyboardScrollView>
    </SafeAreaView>
  );
}
