'use client';

import {
  DropdownMenu,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';

// A long page in the sidebar layout. On a phone the header slides away
// while the page scrolls down, and comes back when it scrolls up.
export default function Page() {
  return (
    <ResponsiveSidebarAppLayout
      header={
        <ResponsiveSidebarAppHeader
          className="test-header"
          logo={<strong>Acme</strong>}
          actions={
            <DropdownMenu
              label="Account"
              buttonProps={{ variant: 'text', id: 'account' }}
              items={[{ label: 'Log out', action: () => {} }]}
            />
          }
        />
      }
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/header-scroll">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
    >
      <p>Top of the page</p>
      <div style={{ height: 3000 }} />
      <p>End of the page</p>
    </ResponsiveSidebarAppLayout>
  );
}
