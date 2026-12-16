import { createContext } from 'react';

// null outside a navigation stack. Portals follow their React owner even
// when they live outside the inert view in the DOM.
export const ViewActiveContext = createContext<boolean | null>(null);
