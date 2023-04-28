import * as React from 'react';

import { HamburgerButton } from './HamburgerButton';
import { useBoolean } from './useBoolean';

export function Basic() {
  const open = useBoolean();
  return <HamburgerButton open={open.value} onClick={open.toggle} />;
}
