import { createContext, type CSSProperties } from 'react';

/**
 * The class and theme variables of the closest `ThemeScope`. Content in a
 * portal is not inside the scope in the DOM, so it sets them itself to keep
 * the colors of the scope.
 */
export const ThemeScopeContext = createContext<{
  className: string;
  style: CSSProperties;
} | null>(null);
