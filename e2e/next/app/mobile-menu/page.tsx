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
  useConfirm,
  useActionSheet,
  ThemeScope,
  createTheme,
} from '@devmoods/ui';
import { useEffect, useState } from 'react';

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

function MenuRequests() {
  const confirm = useConfirm();
  const choose = useActionSheet();
  const [answer, setAnswer] = useState('');
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          const ok = await confirm({
            title: 'Delete file?',
            confirmLabel: 'Delete',
          });
          setAnswer(ok ? 'Deleted' : 'Cancelled');
        }}
      >
        Confirm
      </button>
      <button
        type="button"
        onClick={async () => {
          const result = await choose({
            title: 'File actions',
            actions: [{ id: 'Copied', label: 'Copy' }],
          });
          setAnswer(result ?? 'Cancelled');
        }}
      >
        Choose
      </button>
      <output aria-label="Answer">{answer}</output>
    </>
  );
}

function Notify({ undo }: { undo: () => void }) {
  const toast = useToast();
  useEffect(() => {
    toast({
      title: 'New message',
      duration: Infinity,
      action: { label: 'Undo message', onClick: undo },
    });
  }, [toast, undo]);
  return null;
}

export default function Page() {
  const [released, setReleased] = useState(false);
  const [message, setMessage] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [searching, setSearching] = useState(false);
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
            <MenuRequests />
            <button type="button" onClick={() => setSearching(true)}>
              Search everything
            </button>
            <button type="button" onClick={() => setReleased(true)}>
              Release control
            </button>
            <button type="button" onClick={() => setMessage(true)}>
              {message ? 'Sent' : 'Notify'}
            </button>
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
        <div>
          <button type="button" id="adjacent">
            Adjacent
          </button>
          {message && (
            <ToastProvider>
              <Notify undo={() => setMessage(false)} />
            </ToastProvider>
          )}
        </div>
      </ResponsiveSidebarAppLayout>
      <CommandPalette
        aria-label="Search everything"
        isOpen={searching}
        onDismiss={() => setSearching(false)}
        items={[{ id: 'orders', label: 'All orders' }]}
      />
      <button type="button" id="released" inert={!released}>
        Released
      </button>
      <button type="button" id="outside" inert={updated}>
        Outside
      </button>
    </ThemeScope>
  );
}
