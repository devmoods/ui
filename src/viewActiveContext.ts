import {
  createContext,
  type RefCallback,
  use,
  useCallback,
  useState,
} from 'react';

import { useForkedRef } from './utils';

// null outside a navigation stack. Portals follow their React owner even
// when they live outside the inert view in the DOM.
export const ViewActiveContext = createContext<boolean | null>(null);

// A drawer or stack view can own dialogs elsewhere in the document.
export const ViewPortalContext = createContext<RefCallback<HTMLElement> | null>(
  null,
);

export function useViewPortals() {
  const [portals] = useState(() => new Set<HTMLElement>());
  const addPortal = useCallback(
    (node: HTMLElement) => {
      portals.add(node);
      return () => {
        portals.delete(node);
      };
    },
    [portals],
  );
  // A dialog in a nested view belongs to the enclosing view too.
  const registerPortal = useForkedRef<HTMLElement>(
    use(ViewPortalContext),
    addPortal,
  );

  return { portals, registerPortal };
}
