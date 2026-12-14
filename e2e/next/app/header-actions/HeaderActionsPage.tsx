'use client';

import {
  Button,
  DarkModeSwitch,
  DropdownMenu,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';
import { IoIosSettings } from 'react-icons/io';

// A header with a user menu with a long name in `actions`, like the dugnad
// example in devmoods/express-extras. On a phone the menu button, the logo
// and the actions must stay on one row. `reversed` puts the user menu
// first, `link` has an account link with a long unbroken user name before
// the switch, and `icon` has only a small icon button.
export function HeaderActionsPage({
  variant = 'default',
}: {
  variant?: 'default' | 'reversed' | 'link' | 'icon';
}) {
  const darkMode = <DarkModeSwitch key="dark-mode" />;
  const user = (
    <DropdownMenu
      key="user"
      label="Ola Nordmann-Bjørnstjernesen Haugland"
      buttonProps={{ variant: 'text', id: 'user' }}
      items={[{ label: 'Log out', action: () => {} }]}
    />
  );
  const actions =
    variant === 'icon' ? (
      <Button
        id="settings"
        size="s"
        variant="text"
        icon={<IoIosSettings />}
        aria-label="Settings"
      />
    ) : variant === 'link' ? (
      [
        <a key="account" id="account" href="/header-actions/link">
          olanordmannbjornstjernesenhaugland
        </a>,
        darkMode,
      ]
    ) : variant === 'reversed' ? (
      [user, darkMode]
    ) : (
      [darkMode, user]
    );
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
          actions={actions}
        />
      }
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/header-actions">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
    >
      <p>Content</p>
      {/* A short label is centered in a wide button. */}
      <Button id="wide" style={{ width: 240 }}>
        OK
      </Button>
      {/* An app can still put the label at the start. */}
      <Button id="start" style={{ width: 240, justifyContent: 'flex-start' }}>
        OK
      </Button>
    </ResponsiveSidebarAppLayout>
  );
}
