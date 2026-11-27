import { createContext, useContext, type PropsWithChildren } from 'react';
import type { CurrentUserResponse } from '@saffron/contracts';
import { authClient } from '@/lib/auth-client';

type AuthContextValue = {
  user: CurrentUserResponse['user'] | null;
  loading: boolean;
  unavailable: boolean;
  retry: () => void;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const { data, isPending, error, refetch } = authClient.useSession();
  return (
    <AuthContext.Provider
      value={{
        user: error ? null : (data?.user ?? null),
        loading: isPending,
        unavailable: !!error,
        retry: () => {
          void refetch();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth requires AuthProvider');
  return context;
}
