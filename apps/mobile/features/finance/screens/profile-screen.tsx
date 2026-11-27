import { useState } from 'react';
import { View } from 'react-native';
import { Screen, Section } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/components/theme/theme-provider';
import { useAuth } from '@/components/auth-provider';
import { authClient } from '@/lib/auth-client';
import { routes } from '@/lib/navigation/routes';
import { RowLink, Chevron } from '../components/finance-ui';

export default function ProfileScreen() {
  const { user } = useAuth();
  const theme = useTheme();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signOut() {
    setPending(true);
    setError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error('Sign out failed');
    } catch {
      setError('Couldn’t sign out. Please try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <Screen title="Your profile">
      <Card className="flex-row items-center gap-4 p-6">
        <View
          className="h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.solidTones.purple }}
        >
          <Text className="text-xl font-medium text-white">
            {(user?.name || user?.email || '').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View className="min-w-0 flex-1 gap-1">
          {!!user?.name && <Text className="text-[17px] font-semibold">{user.name}</Text>}
          <Text className="text-sm text-muted-foreground" selectable>
            {user?.email}
          </Text>
        </View>
      </Card>
      <Section title="Household">
        <Card>
          <RowLink href={routes.settings}>
            <Text className="flex-1 text-sm">Household & settings</Text>
            <Chevron />
          </RowLink>
        </Card>
      </Section>
      <Button
        variant="outline"
        className="min-h-12 self-start"
        disabled={pending}
        onPress={() => void signOut()}
      >
        <Text>{pending ? 'Signing out…' : 'Sign out'}</Text>
      </Button>
      {error && (
        <Text role="alert" className="text-sm text-destructive">
          {error}
        </Text>
      )}
    </Screen>
  );
}
