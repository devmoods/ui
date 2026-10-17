import { createContext, type ReactNode, useRef, useState, use } from 'react';

import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { useQuery } from './useQuery';

export interface AuthContextValue<
  User extends { [key: string]: any },
  LoginMethods extends Record<string, (...args: any[]) => Promise<User>>,
> {
  currentUser: User | null;
  login: LoginMethods;
  logout: () => void;
  isPending: boolean;
}

export interface AuthOptions<
  User extends { [key: string]: any },
  LoginMethods extends Record<string, (...args: any[]) => Promise<User>>,
> {
  refreshUser: (signal?: AbortSignal | undefined) => Promise<User | null>;
  logout: () => Promise<void>;
  loginMethods: LoginMethods;
  waitForRefresh?: boolean;
}

export function createAuth<
  User extends { [key: string]: any },
  LoginMethods extends Record<string, (...args: any[]) => Promise<User>>,
>(options: AuthOptions<User, LoginMethods>) {
  const AuthContext = createContext<AuthContextValue<
    User,
    LoginMethods
  > | null>(null);

  function AuthProvider(props: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [tokenRefreshed, setTokenRefreshed] = useState(false);

    // Counts logins and logouts. A refresh that started before one of them
    // is out of date, and must not overwrite the user.
    const authChanges = useRef(0);

    useQuery(async (signal) => {
      const authChangesAtStart = authChanges.current;
      try {
        const refreshedUser = await options.refreshUser(signal);
        if (authChanges.current === authChangesAtStart) {
          setUser(refreshedUser);
        }
      } finally {
        setTokenRefreshed(true);
      }
    }, []);

    const loginMethods = Object.fromEntries(
      Object.entries(options.loginMethods).map(([method, fn]) => {
        return [
          method,
          async (...args: any[]) => {
            const result = await fn(...args);
            authChanges.current += 1;
            setUser(result);
            return result;
          },
        ];
      }),
    ) as LoginMethods;

    const logout = async () => {
      await options.logout();
      authChanges.current += 1;
      setUser(null);
    };

    if (
      options.waitForRefresh != null &&
      options.waitForRefresh &&
      !tokenRefreshed
    ) {
      return (
        <Stack
          alignItems="center"
          justifyContent="center"
          style={{ height: '100vh' }}
        >
          <CircularProgress />
        </Stack>
      );
    }

    const value: AuthContextValue<User, LoginMethods> = {
      currentUser: user,
      login: loginMethods,
      logout,
      isPending: !tokenRefreshed,
    };

    return <AuthContext {...props} value={value} />;
  }

  function useAuth() {
    const context = use(AuthContext);
    if (context == null) {
      throw new Error('AuthProvider missing');
    }
    return context;
  }

  return { AuthProvider, useAuth };
}

export function parseJwt<T>(token: string | null): T | null {
  if (!token) {
    return null;
  }

  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const payload = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
      .join(''),
  );

  return JSON.parse(payload);
}
