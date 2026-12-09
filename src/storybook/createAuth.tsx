import {
  createContext,
  type ReactNode,
  useMemo,
  useRef,
  useState,
  use,
} from 'react';

import { CircularProgress } from '../CircularProgress';
import { Stack } from '../Layout';
import { useQuery } from '../useQuery';

export interface AuthContextValue<
  User extends { [key: string]: any },
  LoginMethods extends Record<string, (...args: any[]) => Promise<User>>,
> {
  currentUser: User | null;
  login: LoginMethods;
  logout: () => Promise<void>;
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
        if (!signal?.aborted && authChanges.current === authChangesAtStart) {
          setUser(refreshedUser);
        }
      } finally {
        // An aborted refresh (StrictMode, or a hidden <Activity>) has a new
        // refresh running after it. Wait for that one instead.
        if (!signal?.aborted) {
          setTokenRefreshed(true);
        }
      }
    }, []);

    // The same functions on every render, so the context value only
    // changes when the user or the refresh does.
    const { loginMethods, logout } = useMemo(
      () => ({
        loginMethods: Object.fromEntries(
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
        ) as LoginMethods,
        logout: async () => {
          await options.logout();
          authChanges.current += 1;
          setUser(null);
        },
      }),
      [],
    );

    const value = useMemo<AuthContextValue<User, LoginMethods>>(
      () => ({
        currentUser: user,
        login: loginMethods,
        logout,
        isPending: !tokenRefreshed,
      }),
      [user, loginMethods, logout, tokenRefreshed],
    );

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
