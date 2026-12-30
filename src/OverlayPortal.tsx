// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  Activity,
  cloneElement,
  type ReactElement,
  type Ref,
  type RefObject,
  use,
  useState,
} from 'react';

import { CloseWatcherParent } from './useCloseWatcher';
import { ViewActiveContext, ViewPortalContext } from './viewActiveContext';

export function OverlayPortal({
  value,
  modalRef,
  children,
}: {
  value: HTMLElement | null;
  modalRef?: RefObject<HTMLElement | null> | null;
  children: ReactElement<{
    portalElement?: (element: HTMLElement) => HTMLElement;
    portalRef?: Ref<HTMLElement>;
  }>;
}) {
  const active = use(ViewActiveContext);
  const portalRef = use(ViewPortalContext);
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
    <CloseWatcherParent value={modalRef ?? use(CloseWatcherParent)}>
      <Ariakit.PortalContext value={value}>
        {active === null ? (
          portalRef ? (
            cloneElement(children, { portalRef })
          ) : (
            children
          )
        ) : (
          <Activity mode={active ? 'visible' : 'hidden'}>
            {cloneElement(children, { portalElement, portalRef })}
          </Activity>
        )}
      </Ariakit.PortalContext>
    </CloseWatcherParent>
  );
}
