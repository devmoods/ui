// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  Activity,
  cloneElement,
  type ReactElement,
  use,
  useState,
} from 'react';

import { ViewActiveContext } from './viewActiveContext';

export function OverlayPortal({
  value,
  children,
}: {
  value: HTMLElement | null;
  children: ReactElement<{
    portalElement?: (element: HTMLElement) => HTMLElement;
  }>;
}) {
  const active = use(ViewActiveContext);
  // Ariakit detaches the portal on effect cleanup. Reuse its destination
  // when Activity resumes, or React remounts the popup and loses field values.
  const [portalElement] = useState(() => {
    let node: HTMLElement;
    return (element: HTMLElement) =>
      (node ??= element.ownerDocument.createElement('div'));
  });
  // Suspend the popup's focus trap as well as hiding it. Keep the trigger
  // and the rest of the view live for the swipe preview.
  return (
    <Ariakit.PortalContext value={value}>
      {active === null ? (
        children
      ) : (
        <Activity mode={active ? 'visible' : 'hidden'}>
          {cloneElement(children, { portalElement })}
        </Activity>
      )}
    </Ariakit.PortalContext>
  );
}
