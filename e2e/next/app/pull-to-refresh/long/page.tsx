'use client';

import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';
import { useState } from 'react';

// A long page in the layout. The test fakes standalone mode.
export default function Page() {
  const [count, setCount] = useState(0);

  return (
    <ResponsiveSidebarAppLayout
      header={<ResponsiveSidebarAppHeader logo={<strong>Acme</strong>} />}
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/pull-to-refresh/long">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
      onRefresh={() => setCount((last) => last + 1)}
    >
      <p>Refreshed {count} times</p>
      {Array.from({ length: 80 }, (_, i) => (
        <p key={i}>Line {i + 1}</p>
      ))}
    </ResponsiveSidebarAppLayout>
  );
}
