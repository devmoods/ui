import { createContext, type CSSProperties } from 'react';

/**
 * The class and theme variables of the closest `ThemeScope`. Content in a
 * portal is not inside the scope in the DOM, so it sets them itself to keep
 * the colors of the scope. Without the z-index scale: the portal stacks
 * with the page or Modal it is in.
 */
export const ThemeScopeContext = createContext<{
  className: string;
  style: CSSProperties;
  mode: 'dark' | 'light';
} | null>(null);
