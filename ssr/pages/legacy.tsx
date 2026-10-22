import { Button, Stack } from '@devmoods/ui';
import { Helmet, HelmetProvider } from '@devmoods/ui/helmet';
import { useState } from 'react';

export function getServerSideProps() {
  return { props: { renderedAt: 'server' } };
}

// A Pages Router page with getServerSideProps.
export default function Legacy({ renderedAt }: { renderedAt: string }) {
  const [count, setCount] = useState(0);
  return (
    <HelmetProvider>
      <Helmet>
        <title>Pages Router</title>
      </Helmet>
      <Stack padding="m" spacing="m">
        <p id="legacy">
          Rendered on the {renderedAt}, count={count}
        </p>
        <Button onClick={() => setCount((c) => c + 1)}>+1</Button>
      </Stack>
    </HelmetProvider>
  );
}
