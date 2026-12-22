'use client';

import {
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
} from '@devmoods/ui';
import { useState } from 'react';

// A short page in the phone layout. The test fakes standalone mode.
export default function Page() {
  const [count, setCount] = useState(0);

  return (
    <ResponsiveMobileAppLayout
      header={
        <ResponsiveMobileAppHeader title="Acme">
          <strong>Acme</strong>
        </ResponsiveMobileAppHeader>
      }
      onRefresh={() => setCount((last) => last + 1)}
    >
      <p>Refreshed {count} times</p>
    </ResponsiveMobileAppLayout>
  );
}
