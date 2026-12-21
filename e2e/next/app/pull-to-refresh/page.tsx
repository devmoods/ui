'use client';

import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';
import { useState } from 'react';

// A short page in the layout, with a box that keeps its scrolling to
// itself, like the grid of a Spreadsheet. The test fakes standalone mode.
export default function Page() {
  const [count, setCount] = useState(0);

  return (
    <ResponsiveSidebarAppLayout
      header={<ResponsiveSidebarAppHeader logo={<strong>Acme</strong>} />}
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/pull-to-refresh">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
      onRefresh={() => setCount((last) => last + 1)}
    >
      <p>Refreshed {count} times</p>
      <div
        data-testid="contained"
        style={{
          height: 120,
          overflowY: 'auto',
          overscrollBehaviorY: 'contain',
        }}
      >
        {Array.from({ length: 20 }, (_, i) => (
          <p key={i}>Row {i + 1}</p>
        ))}
      </div>
    </ResponsiveSidebarAppLayout>
  );
}
