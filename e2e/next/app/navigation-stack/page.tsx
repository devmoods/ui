'use client';

import { MobileNavigationStack, Modal, Sparkline } from '@devmoods/ui';
import { useState } from 'react';

const home = { key: 'home', content: 'Home' };

export default function Page() {
  const [outer, setOuter] = useState(0);
  const [inner, setInner] = useState(0);
  const [modal, setModal] = useState(false);
  const [pushed, setPushed] = useState(false);
  const [wide, setWide] = useState(false);
  const [finish, setFinish] = useState<(() => void) | null>(null);
  const [popped, setPopped] = useState(false);

  const detail = {
    key: 'detail',
    content: (
      <>
        <div style={{ padding: 16 }}>
          <Sparkline aria-label="Visits" data={[10, 20, 30]} height={80} />
          <button type="button" onClick={() => setModal(true)}>
            Open dialog
          </button>
          <button type="button" onClick={() => setWide(true)}>
            Wide content
          </button>
        </div>
        {wide && (
          <div style={{ width: 900, textAlign: 'right' }}>
            <span>Far end</span>
          </div>
        )}
        <MobileNavigationStack
          data-testid="inner"
          style={{ height: 150 }}
          views={[home, { key: 'item', content: 'Nested item' }]}
          swipeBack
          onBack={() => setInner((n) => n + 1)}
        />
        <Modal title="Options" isOpen={modal} onDismiss={() => setModal(false)}>
          <input aria-label="Draft" />
          <button type="button" onClick={() => setPushed(true)}>
            Push view
          </button>
        </Modal>
      </>
    ),
  };
  const next = {
    key: 'next',
    content: (
      <button type="button" onClick={() => setPushed(false)}>
        Return to options
      </button>
    ),
  };

  return (
    <main>
      <MobileNavigationStack
        data-testid="outer"
        style={{ height: 550 }}
        views={popped ? [home] : pushed ? [home, detail, next] : [home, detail]}
        swipeBack
        onBack={() => {
          setOuter((n) => n + 1);
          // Hold the navigation open like an asynchronous router.
          return new Promise<void>((resolve) => {
            setFinish(() => () => {
              setPopped(true);
              resolve();
            });
          });
        }}
      />
      <output>
        Outer {outer}, inner {inner}
      </output>
      {finish && (
        <button type="button" onClick={finish}>
          Finish pop
        </button>
      )}
    </main>
  );
}
