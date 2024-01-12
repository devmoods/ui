import { useSyncExternalStore, type ReactNode } from 'react';

export interface ClientOnlyProps {
  children: ReactNode;
  fallback?: ReactNode;
}

const noop = () => () => {};

const server = Symbol();
const client = Symbol();

export function useClientOnly() {
  const value = useSyncExternalStore(
    noop,
    () => client,
    () => server,
  );

  return value === client;
}

export function ClientOnly({ children, fallback = null }: ClientOnlyProps) {
  const isClient = useClientOnly();

  if (!isClient) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
