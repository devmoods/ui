import { Loader } from '@devmoods/ui';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { SlowClient } from '../../components/SlowClient';

async function Slow() {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return <SlowClient />;
}

// Client components that stream in under Suspense.
export default async function Page() {
  await connection();
  return (
    <div>
      <p>Before stream</p>
      <Suspense fallback={<Loader />}>
        <Slow />
      </Suspense>
    </div>
  );
}
