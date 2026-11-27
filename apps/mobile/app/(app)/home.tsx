import { Redirect } from 'expo-router';
import { routes } from '@/lib/navigation/routes';
// Preserve existing auth callbacks and bookmarks without creating a Home tab.
export default function HomeRedirect() {
  return <Redirect href={routes.budget} />;
}
