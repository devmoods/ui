'use client';
import {
  Button,
  FloatingBar,
  FloatingButton,
  Input,
  MobileNavigationStack,
  MobilePage,
  MobileTabBar,
  MobileTabBarItem,
} from '@devmoods/ui';
import { type CSSProperties, useState } from 'react';

const tabs = ['List', 'Short', 'Plain', 'Filter', 'Toolbar', 'Chat'];

// The pages of an app in the first view of a stack, on a phone with a home
// indicator.
export default function MobileTabBarStackPage() {
  const [tab, setTab] = useState('List');
  const [isOpen, setOpen] = useState(false);
  const [stays, setStays] = useState(false);

  const rows = Array.from({ length: 40 }, (_, index) => (
    <p key={index}>
      <a href={`#row-${index + 1}`}>Row {index + 1}</a>
    </p>
  ));
  const pages: Record<string, React.ReactNode> = {
    List: (
      <MobilePage key="list" title="List">
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Button onClick={() => setStays(true)}>Keep the bar</Button>
        {rows}
        <Input label="Last" name="last" />
        <FloatingButton icon={<b>+</b>} aria-label="New" />
      </MobilePage>
    ),
    Short: (
      <MobilePage key="short" title="Short">
        Nothing here
      </MobilePage>
    ),
    Plain: <p key="plain">Only a text</p>,
    Filter: (
      <MobilePage key="filter" title="Filter">
        {rows}
        <FloatingBar as="nav" aria-label="Filter">
          <Input aria-label="Filter rows" name="filter" />
        </FloatingBar>
      </MobilePage>
    ),
    Toolbar: (
      <MobilePage
        key="toolbar"
        title="Toolbar"
        toolbar={<Input aria-label="Comment" name="comment" />}
      >
        {rows}
      </MobilePage>
    ),
    Chat: (
      <MobilePage
        key="chat"
        title="Chat"
        scroll="content"
        toolbar={<Input aria-label="Message" name="message" />}
      >
        <div style={{ flex: 1, overflow: 'auto' }}>{rows}</div>
      </MobilePage>
    ),
  };

  const bar = (
    <MobileTabBar>
      {tabs.map((name) => (
        <MobileTabBarItem
          key={name}
          as="button"
          icon={<svg />}
          aria-current={name === tab ? 'page' : undefined}
          onClick={() => setTab(name)}
        >
          {name}
        </MobileTabBarItem>
      ))}
    </MobileTabBar>
  );

  return (
    <div style={{ '--safe-area-bottom': '34px' } as CSSProperties}>
      <MobileNavigationStack
        views={[
          {
            key: 'main',
            content: (
              <>
                {pages[tab]}
                {!stays && bar}
              </>
            ),
          },
          ...(isOpen
            ? [
                {
                  key: 'row',
                  content: (
                    <MobilePage title="Row" onBack={() => setOpen(false)}>
                      One row
                    </MobilePage>
                  ),
                },
              ]
            : []),
        ]}
        onBack={() => setOpen(false)}
        avoidKeyboard
      />
      {stays && bar}
    </div>
  );
}
