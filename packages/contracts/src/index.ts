export interface HealthResponse {
  status: 'ok';
  service: 'saffron-api';
  database: 'disabled' | 'connected' | 'disconnected';
}

export type SignInProvider = 'google' | 'apple';

export interface AuthCapabilities {
  providers: Record<SignInProvider, boolean>;
}

export interface CurrentUserResponse {
  user: { id: string; name: string; email: string; emailVerified: boolean };
}
