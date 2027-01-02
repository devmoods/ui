'use client';
import {
  Button,
  FloatingBar,
  MobilePage,
  MobileTabBar,
  MobileTabBarItem,
  Modal,
} from '@devmoods/ui';
import { useState } from 'react';

// No element around the page and the bar, so the bar is right in the body, and
// so is the modal.
export default function MobileTabBarBodyPage() {
  const [isOpen, setOpen] = useState(false);

  return (
    <>
      <MobilePage title="Notes">
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Modal
          title="Note"
          placement="bottom"
          isOpen={isOpen}
          onDismiss={() => setOpen(false)}
        >
          <p>A short note</p>
          <FloatingBar as="nav" aria-label="Note">
            2 words
          </FloatingBar>
        </Modal>
      </MobilePage>
      <MobileTabBar>
        <MobileTabBarItem href="#notes" icon={<svg />} aria-current="page">
          Notes
        </MobileTabBarItem>
      </MobileTabBar>
    </>
  );
}
