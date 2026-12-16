'use client';

import {
  MobileNavigationStack,
  Modal,
  Picker,
  Popover,
  Sparkline,
} from '@devmoods/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';

const home = { key: 'home', content: 'Home' };

export default function Page() {
  const [outer, setOuter] = useState(0);
  const [inner, setInner] = useState(0);
  const [modal, setModal] = useState(false);
  const [pushed, setPushed] = useState(false);
  const [wide, setWide] = useState(false);
  const [decision, setDecision] = useState<
    ((choice: 'pop' | 'stay' | 'fail') => void) | null
  >(null);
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
          <Popover title="Note" content={<input aria-label="Note text" />}>
            <button type="button">Edit note</button>
          </Popover>
          <Picker
            label="Fruit"
            sheet
            options={['Apple', 'Cherry', 'Pear', 'Plum', 'Orange'].map(
              (label) => ({ value: label, label }),
            )}
          />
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
        <Modal
          title="Options"
          sheet
          isOpen={modal}
          onDismiss={() => setModal(false)}
        >
          <div style={{ height: 140 }} />
          <input aria-label="Draft" />
          <button type="button" onClick={() => setPushed(true)}>
            Push view
          </button>
        </Modal>
        {decision &&
          createPortal(
            <button type="button" onClick={() => decision('stay')}>
              Keep editing
            </button>,
            document.body,
          )}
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
        onKeyDownCapture={(event) => {
          if (event.key === 'F2') {
            setPushed(true);
          }
        }}
        onBack={() => {
          setOuter((n) => n + 1);
          // Hold the navigation open like an asynchronous router.
          return new Promise<void>((resolve, reject) => {
            setDecision(() => (choice: 'pop' | 'stay' | 'fail') => {
              setDecision(null);
              setPopped(choice === 'pop');
              if (choice === 'fail') {
                reject(new Error('Navigation failed'));
              } else {
                resolve();
              }
            });
          });
        }}
      />
      <output>
        Outer {outer}, inner {inner}
      </output>
      {decision && (
        <>
          <button type="button" onClick={() => decision('pop')}>
            Finish pop
          </button>
          <button type="button" onClick={() => decision('fail')}>
            Reject
          </button>
        </>
      )}
    </main>
  );
}
