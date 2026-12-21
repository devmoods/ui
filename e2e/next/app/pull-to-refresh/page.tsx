'use client';

import {
  Input,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';
import { useState } from 'react';

// A short page in the layout, with a box that keeps its scrolling to
// itself, like the grid of a Spreadsheet, and a multiline field. The test
// fakes standalone mode.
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
      {/* A top margin on the first child must not add scroll. */}
      <p style={{ marginTop: 16 }}>Refreshed {count} times</p>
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
      <Input multiline rows={3} label="Notes" />
    </ResponsiveSidebarAppLayout>
  );
}
