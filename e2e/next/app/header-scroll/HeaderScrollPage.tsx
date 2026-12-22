'use client';

import {
  DropdownMenu,
  Modal,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
} from '@devmoods/ui';
import { useState } from 'react';

// A long page in the sidebar layout. On a phone the header moves away
// while the page scrolls down, and comes back when it scrolls up. The
// button at the bottom of the screen opens a Modal from anywhere on the
// page. The Modal can remove the long list, so the page fits the screen.
// `wrapped` puts the header in a <header>, after a hidden element.
export function HeaderScrollPage({
  variant = 'default',
}: {
  variant?: 'default' | 'wrapped';
}) {
  const [open, setOpen] = useState(false);
  const [short, setShort] = useState(false);
  const header = (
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
  );
  return (
    <ResponsiveSidebarAppLayout
      // No slide, so the tests see where the header ends up.
      style={{ ['--sidebar-duration' as string]: '0s' }}
      header={
        variant === 'wrapped' ? (
          <>
            <div hidden />
            <header>{header}</header>
          </>
        ) : (
          header
        )
      }
      sidebar={
        <ResponsiveSidebarAppSidebarMenuItem href="/header-scroll">
          Home
        </ResponsiveSidebarAppSidebarMenuItem>
      }
    >
      <p>Top of the page</p>
      <div style={{ height: short ? 0 : 3000 }} />
      <p>End of the page</p>
      <button
        type="button"
        style={{ position: 'fixed', bottom: 16, right: 16 }}
        onClick={() => setOpen(true)}
      >
        Open dialog
      </button>
      <Modal title="Details" isOpen={open} onDismiss={() => setOpen(false)}>
        <button type="button" onClick={() => setShort(true)}>
          Remove the list
        </button>
      </Modal>
    </ResponsiveSidebarAppLayout>
  );
}
