import { createAuthClient } from 'better-auth/react';
import { apiUrl } from './api';

// Web-first: the browser stores the HttpOnly session cookie, never localStorage.
// Native sign-in needs the Expo auth plugin + SecureStore before it is enabled.
export const authClient = createAuthClient({
  baseURL: `${apiUrl()}/auth`,
  fetchOptions: { credentials: 'include', timeout: 10000 },
});
