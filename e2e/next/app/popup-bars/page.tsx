'use client';

import {
  Button,
  CommandPalette,
  ImageLightbox,
  Modal,
  Picker,
  Stack,
} from '@devmoods/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';

const PHOTOS = [{ src: '/test.png', alt: 'Photo' }];

// A sheet in the native modal <dialog> of a web component. The styles of the
// page do not go into a shadow root, so it gets a copy.
function ShadowSheet() {
  const [shadow, setShadow] = useState<ShadowRoot>();
  const [isOpen, setIsOpen] = useState(false);

  function openDialog() {
    const css = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .map((rule) => rule.cssText);
    const styles = new CSSStyleSheet();
    styles.replaceSync(css.join('\n'));
    shadow!.adoptedStyleSheets = [styles];
    shadow!.querySelector('dialog')!.showModal();
  }

  return (
    <>
      <Button onClick={openDialog}>Web component</Button>
      <div
        ref={(host) => {
          if (host && !host.shadowRoot) {
            setShadow(host.attachShadow({ mode: 'open' }));
          }
        }}
      />
      {shadow &&
        createPortal(
          <dialog aria-label="Native">
            <Button onClick={() => setIsOpen(true)}>Shadow sheet</Button>
            <Modal
              title="Shadow sheet"
              sheet
              isOpen={isOpen}
              onDismiss={() => setIsOpen(false)}
              style={{ backgroundColor: 'rgb(0, 128, 0)' }}
            >
              In a shadow root
            </Modal>
          </dialog>,
          shadow,
        )}
    </>
  );
}

// Every popup that dims the page, under a header with its own color.
export default function Page() {
  const [popup, setPopup] = useState('');
  const [nested, setNested] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [city, setCity] = useState<string | null>('Oslo');
  const close = () => setPopup('');

  return (
    <main>
      {/* The link is what the hit test finds. It has no color. */}
      <header
        style={{
          position: 'fixed',
          insetInline: 0,
          top: 0,
          zIndex: 1,
          background: 'rgb(0, 0, 128)',
        }}
      >
        <a
          href="/popup-bars"
          style={{ display: 'block', height: 60, color: 'white' }}
        >
          Acme
        </a>
      </header>

      <Stack spacing="s" style={{ padding: '80px 16px', height: 2000 }}>
        <Button onClick={() => setPopup('sheet')}>Sheet</Button>
        <Button onClick={() => setPopup('center')}>Center</Button>
        <Button onClick={() => setPopup('auto')}>Auto</Button>
        <Button onClick={() => setPopup('drawer')}>Drawer</Button>
        <Button onClick={() => setPopup('palette')}>Palette</Button>
        <Button onClick={() => setPopup('lightbox')}>Lightbox</Button>
        <Button onClick={() => setMounted(true)}>Mounted</Button>
        <Picker
          label="City"
          options={['Oslo', 'Bergen'].map((name) => ({
            label: name,
            value: name,
          }))}
          value={city}
          onChange={setCity}
        />
        <ShadowSheet />
      </Stack>

      <Modal
        title="Sheet"
        sheet
        isOpen={popup === 'sheet'}
        onDismiss={close}
        style={{ backgroundColor: 'rgb(0, 128, 0)' }}
      >
        <Button onClick={() => setNested(true)}>Nested</Button>
        <Modal
          title="Nested"
          isOpen={nested}
          onDismiss={() => setNested(false)}
        >
          On top of the sheet
        </Modal>
      </Modal>
      {/* The class is for a z-index from the test. */}
      <Modal
        title="Center"
        className="app-modal"
        isOpen={popup === 'center'}
        onDismiss={close}
      >
        <Button onClick={close}>Save</Button>
      </Modal>
      <Modal
        title="Auto"
        style={{ zIndex: 'auto' }}
        isOpen={popup === 'auto'}
        onDismiss={close}
      >
        <Button onClick={close}>Save</Button>
      </Modal>
      <Modal
        title="Drawer"
        placement="right"
        isOpen={popup === 'drawer'}
        onDismiss={close}
        style={{ backgroundColor: 'rgb(0, 128, 0)' }}
      >
        At the right edge
      </Modal>
      {/* Mounted when it opens, and gone at once when it closes. */}
      {mounted && (
        <Modal title="Mounted" onDismiss={() => setMounted(false)}>
          Mounted open
        </Modal>
      )}
      <CommandPalette
        isOpen={popup === 'palette'}
        onDismiss={close}
        items={[{ id: 'view', label: 'View' }]}
      />
      <ImageLightbox
        images={PHOTOS}
        currentImage={0}
        onImageChange={() => {}}
        open={popup === 'lightbox'}
        onClose={close}
      />
    </main>
  );
}
