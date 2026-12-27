'use client';

import { Button, Input, MobileNavigationStack, MobilePage } from '@devmoods/ui';
import { useState } from 'react';

// Pages in a stack that makes room for the keyboard itself.
export default function Page() {
  const [isChatOpen, setChatOpen] = useState(false);
  // Off and on again, the page hears about the keyboard before the stack.
  const [avoidKeyboard, setAvoidKeyboard] = useState(true);

  const views = [
    {
      key: 'form',
      content: (
        <MobilePage
          title="Order"
          end={
            <Button onClick={() => setAvoidKeyboard(!avoidKeyboard)}>
              {avoidKeyboard ? 'Turn off' : 'Turn on'}
            </Button>
          }
          onRefresh={() => {}}
          toolbar={<Button onClick={() => setChatOpen(true)}>Chat</Button>}
        >
          {Array.from({ length: 20 }, (_, i) => (
            <Input key={i} label={`Field ${i + 1}`} />
          ))}
        </MobilePage>
      ),
    },
  ];
  if (isChatOpen) {
    views.push({
      key: 'chat',
      content: (
        <MobilePage
          title="Chat"
          scroll="content"
          onBack={() => setChatOpen(false)}
          onRefresh={() => {}}
          toolbar={<Input aria-label="Message" />}
        >
          {/* Keyboard users need focus to scroll it. */}
          {/* oxlint-disable jsx_a11y/no-noninteractive-tabindex */}
          <div
            role="log"
            aria-label="Messages"
            tabIndex={0}
            style={{ flex: 1, minHeight: 0, overflow: 'auto' }}
          >
            {Array.from({ length: 60 }, (_, i) => (
              <p key={i}>Message {i + 1}</p>
            ))}
          </div>
        </MobilePage>
      ),
    });
  }

  return (
    <MobileNavigationStack
      views={views}
      onBack={() => setChatOpen(false)}
      avoidKeyboard={avoidKeyboard}
      swipeBack
      swipeArea="screen"
    />
  );
}
