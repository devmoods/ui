import { createContext } from 'react';

/**
 * `listGroup.appearance` of the closest `ThemeProvider` or `ThemeScope`. On
 * its own, so an app with a `ListGroup` does not get all of `theme.tsx`.
 */
export const ListGroupAppearanceContext = createContext<
  'default' | 'grouped' | undefined
>(undefined);
