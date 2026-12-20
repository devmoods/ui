'use client';
import {
  CommandPalette,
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
export default function Page() {
  return (
    <ThemeScope theme={theme}>
      <ResponsiveSidebarAppLayout
        header={
          <ResponsiveSidebarAppHeader logo="Store">
            {null}
          </ResponsiveSidebarAppHeader>
        }
        sidebar={
          <ResponsiveSidebarAppSidebarSection title="Shop">
            <ResponsiveSidebarAppSidebarMenuItem href="#orders">
              Orders
            </ResponsiveSidebarAppSidebarMenuItem>
          </ResponsiveSidebarAppSidebarSection>
        }
      >
        <ToastProvider>
          <PageActions />
        </ToastProvider>
      </ResponsiveSidebarAppLayout>
      <button type="button" id="outside">
        Outside
      </button>
    </ThemeScope>
  );
}
