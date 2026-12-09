import { createContext } from 'react';

/**
 * True inside a Loader, which already says "Loading" to screen readers.
 * Not exported from the package.
 */
export const InsideLoaderContext = createContext(false);
