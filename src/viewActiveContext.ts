import { createContext, type RefCallback } from 'react';

// null outside a navigation stack. Portals follow their React owner even
// when they live outside the inert view in the DOM.
export const ViewActiveContext = createContext<boolean | null>(null);

// A swipe on the exposed part of a view must also check for dialogs that
// the view rendered elsewhere in the document.
export const ViewPortalContext = createContext<RefCallback<HTMLElement> | null>(
  null,
);
