import styles from './ThemeScope.module.scss';

import { type CSSProperties } from 'react';

import { isDarkTheme, type Theme } from './theme';
import { cx, flatten, withAs } from './utils';

export interface ThemeScopeProps {
  theme: Theme;
}

/**
 * The CSS variables of a theme, as an inline style. Setting them on an
 * element gives everything inside it that theme.
 */
export function getThemeStyle(theme: Theme): CSSProperties {
  return Object.fromEntries(
    Object.entries(flatten(theme.tokens as any))
      .filter(([, token]) => token != null)
      .map(([key, token]) => [`--${key}`, String(token)]),
  ) as CSSProperties;
}

/**
 * Shows its children in another theme than the rest of the page, for
 * example to preview a theme the user is about to pick. The page theme
 * still comes from `ThemeProvider`.
 */
export const ThemeScope = withAs<ThemeScopeProps, 'div'>(function ThemeScope({
  as: Component = 'div',
  theme,
  className,
  style,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.themeScope, className)}
      style={{
        ...getThemeStyle(theme),
        // Scroll bars and native inputs follow the theme.
        colorScheme: isDarkTheme(theme) ? 'dark' : 'light',
        ...style,
      }}
    />
  );
});
