import { useState } from 'react';

import { Button, ErrorBoundary, Panel } from '.';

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
  const [value, setValue] = useState(0.5);
  // eslint-disable-next-line react-hooks/purity
  const random = Math.random();
  return (
    <ErrorBoundary
      onReset={() => setValue(1)}
      fallback={({ error, resetErrorBoundary }) => (
        <Panel>
          {error.message}

          <Button onClick={resetErrorBoundary}>Reset</Button>
        </Panel>
      )}
    >
      {random > value ? <Throw /> : 'You got lucky!'}
    </ErrorBoundary>
  );
}
