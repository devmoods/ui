import { createContext, type ReactNode, useState, useContext } from 'react';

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
}

export interface AuthOptions<
  User extends { [key: string]: any },
  LoginMethods extends Record<string, (...args: any[]) => Promise<User>>,
> {
  refreshUser: (signal?: AbortSignal | undefined) => Promise<User | null>;
  logout: () => Promise<void>;
  loginMethods: LoginMethods;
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

    useQuery(async (signal) => {
      try {
        const refreshedUser = await options.refreshUser(signal);
        setUser(refreshedUser);
      } finally {
        setTokenRefreshed(true);
      }
    }, []);

    const loginMethods: LoginMethods = Object.keys(
      options.loginMethods,
    ).reduce<any>((methods, method) => {
      methods[method as any] = async (...args: any[]) => {
        const result = await options.loginMethods[method](...args);
        setUser(result);
        return result;
      };
      return methods;
    }, {} as any);

    const logout = async () => {
      await options.logout();
      setUser(null);
    };

    if (!tokenRefreshed) {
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
    };

    return <AuthContext.Provider {...props} value={value} />;
  }

  function useAuth() {
    const context = useContext(AuthContext);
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
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join(''),
  );

  return JSON.parse(payload);
}
