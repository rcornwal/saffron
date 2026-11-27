import { Redirect } from 'expo-router';
import { useAuth } from '@/components/auth-provider';

export default function Index() {
  const { user } = useAuth();
  return <Redirect href={user ? '/budget' : '/login'} />;
}
