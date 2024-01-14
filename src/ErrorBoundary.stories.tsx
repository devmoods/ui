import { ErrorBoundary } from '.';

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
