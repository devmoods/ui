'use client';
import {
  Input,
  MobilePage,
  MobileTabBar,
  MobileTabBarItem,
} from '@devmoods/ui';
import { type CSSProperties } from 'react';

// The window scrolls, on a phone with a home indicator.
export default function MobileTabBarToolbarPage() {
  return (
    <div style={{ '--safe-area-bottom': '34px' } as CSSProperties}>
      <MobilePage
        title="Toolbar"
        toolbar={<Input aria-label="Comment" name="comment" />}
      >
        {Array.from({ length: 40 }, (_, index) => (
          <p key={index}>
            <a href={`#row-${index + 1}`}>Row {index + 1}</a>
          </p>
        ))}
      </MobilePage>
      <MobileTabBar>
        <MobileTabBarItem href="#home" icon={<svg />} aria-current="page">
          Home
        </MobileTabBarItem>
      </MobileTabBar>
    </div>
  );
}
