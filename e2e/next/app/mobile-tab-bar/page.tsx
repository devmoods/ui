'use client';
import {
  Checkbox,
  Input,
  MobileTabBar,
  MobileTabBarItem,
  type ResponsiveValue,
} from '@devmoods/ui';
import { useState } from 'react';

// The window scrolls, and the page is not as tall as it.
export default function MobileTabBarPage() {
  const [rows, setRows] = useState(40);
  const [show, setShow] = useState<ResponsiveValue<boolean>>();

  return (
    <div>
      <main>
        <h1>Notes</h1>
        <Input label="Search" name="search" />
        <Checkbox
          checked={rows === 2}
          onChange={(event) => setRows(event.currentTarget.checked ? 2 : 40)}
        >
          Few notes
        </Checkbox>
        <Checkbox
          checked={show !== undefined}
          onChange={(event) =>
            setShow(
              event.currentTarget.checked ? [false, true, true] : undefined,
            )
          }
        >
          Only on large screens
        </Checkbox>
        {Array.from({ length: rows }, (_, index) => (
          <p key={index} style={{ margin: 0, padding: '12px 0' }}>
            <a href={`#note-${index + 1}`}>Note {index + 1}</a>
          </p>
        ))}
      </main>
      <MobileTabBar show={show}>
        <MobileTabBarItem href="#notes" icon={<svg />} aria-current="page">
          Notes
        </MobileTabBarItem>
        <MobileTabBarItem href="#news" icon={<svg />} count={120}>
          News with a very long name that is cut
        </MobileTabBarItem>
        <MobileTabBarItem href="#me" icon={<svg />}>
          Me
        </MobileTabBarItem>
      </MobileTabBar>
    </div>
  );
}
