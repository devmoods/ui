'use client';

import {
  DarkModeSwitch,
  DropdownMenu,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';

// A header with a user menu with a long name in `actions`, like the dugnad
// example in devmoods/express-extras. On a phone the menu button, the logo
// and the actions must stay on one row.
export default function Page() {
  return (
    <ResponsiveSidebarAppLayout
      header={
        <ResponsiveSidebarAppHeader
          className="test-header"
          logo={
            <strong id="logo">
              Dugnad for Lilleby skolekorps og musikkforening
            </strong>
          }
          actions={
            <>
              <DarkModeSwitch />
              <DropdownMenu
                label="Ola Nordmann-Bjørnstjernesen Haugland"
                buttonProps={{ variant: 'text', id: 'user' }}
                items={[{ label: 'Log out', action: () => {} }]}
              />
            </>
          }
        />
      }
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/header-actions">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
    >
      <p>Content</p>
    </ResponsiveSidebarAppLayout>
  );
}
