'use client';
import {
  CommandPalette,
  Modal,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
  ResponsiveSidebarAppSidebarSection,
  ToastProvider,
  useToast,
  ThemeScope,
  createTheme,
} from '@devmoods/ui';
import { useState } from 'react';

const theme = createTheme({
  focusRing: { width: '4px' },
  cursor: { pointer: 'default' },
});
function PageActions() {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSaved(true);
          toast({
            title: 'Saved',
            duration: Infinity,
            action: { label: 'Undo', onClick: () => setSaved(false) },
          });
        }}
      >
        {saved ? 'Saved changes' : 'Save'}
      </button>
      <button type="button" onClick={() => setOpen(true)}>
        Commands
      </button>
      <CommandPalette
        isOpen={open}
        onDismiss={() => setOpen(false)}
        items={[
          { id: 'view', label: 'View' },
          { id: 'edit', label: 'Edit', disabled: true },
        ]}
      />
    </>
  );
}
function MenuModal() {
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Settings
      </button>
      <Modal title="Preferences" isOpen={open} onDismiss={() => setOpen(false)}>
        <button type="button" onClick={() => setApplied(true)}>
          {applied ? 'Applied' : 'Apply'}
        </button>
      </Modal>
    </>
  );
}

export default function Page() {
  const [updated, setUpdated] = useState(false);
  return (
    <ThemeScope theme={theme}>
      <ResponsiveSidebarAppLayout
        header={
          <ResponsiveSidebarAppHeader logo="Store">
            {null}
          </ResponsiveSidebarAppHeader>
        }
        sidebar={
          <>
            <ResponsiveSidebarAppSidebarSection title="Shop">
              <ResponsiveSidebarAppSidebarMenuItem href="#orders">
                Orders
              </ResponsiveSidebarAppSidebarMenuItem>
            </ResponsiveSidebarAppSidebarSection>
            <MenuModal />
            <button type="button" onClick={() => setUpdated(true)}>
              Update page
            </button>
          </>
        }
      >
        <ToastProvider>
          <PageActions />
          {updated && (
            <button type="button" autoFocus id="added">
              New control
            </button>
          )}
        </ToastProvider>
      </ResponsiveSidebarAppLayout>
      <button type="button" id="outside" inert={updated}>
        Outside
      </button>
    </ThemeScope>
  );
}
