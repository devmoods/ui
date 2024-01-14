import { ErrorBoundary, Panel } from '.';

const Throw = () => {
  throw new Error('Whoops');
};

export function Basic() {
  return (
    <ErrorBoundary>
      <Throw />
    </ErrorBoundary>
  );
}

export function CustomFallback() {
  return (
    <ErrorBoundary fallback={({ error }) => <Panel>{error.message}</Panel>}>
      <Throw />
    </ErrorBoundary>
  );
}
