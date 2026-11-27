import type { AuthCapabilities, CurrentUserResponse, HealthResponse } from '@saffron/contracts';
import { Platform } from 'react-native';

export function apiUrl() {
  // Expo only inlines public environment variables accessed with dot notation.
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:3000/api`;
  }
  return 'http://localhost:3000/api';
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiUrl()}/health`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('API is unavailable');
  return response.json() as Promise<HealthResponse>;
}

export async function getAuthCapabilities(): Promise<AuthCapabilities> {
  const response = await fetch(`${apiUrl()}/auth-config`, {
    credentials: 'include',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Sign-in is unavailable');
  return response.json() as Promise<AuthCapabilities>;
}

export async function getCurrentUser(): Promise<CurrentUserResponse> {
  const response = await fetch(`${apiUrl()}/me`, {
    credentials: 'include',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Unable to load your profile');
  return response.json() as Promise<CurrentUserResponse>;
}
