import { createContext } from 'react';

/**
 * Goes up when a new question takes the place of the one in an open dialog,
 * as `isOpen` does not change then. The error of the old question is not for
 * the new one.
 */
export const DialogRevisionContext = createContext(0);
