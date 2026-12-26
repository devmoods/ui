import styles from './ThemeScope.module.scss';

import { useMemo, type CSSProperties } from 'react';

import { ListGroupAppearanceContext } from './listGroupAppearance';
import { isDarkTheme, type Theme, type ThemeDefinition } from './theme';
import { ThemeScopeContext } from './themeScopeContext';
import { getThemeVariables } from './themeVariables';
import { cx, withAs } from './utils';

export interface ThemeScopeProps {
  theme: Theme;
}

/**
 * The CSS variables of a theme, as an inline style. Setting them on an
 * element gives everything inside it that theme.
 */
export function getThemeStyle(theme: Theme): CSSProperties {
  return {
    ...Object.fromEntries(
      Object.entries(getThemeVariables(theme)).map(([key, token]) => [
        `--${key}`,
        String(token),
      ]),
    ),
    '--theme-color': theme.tokens.colors.base,
  } as CSSProperties;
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
  // A style set to `undefined` or `null` is left out, so it does not
  // remove the theme's value.
  const ownStyle = Object.fromEntries(
    Object.entries(style ?? {}).filter(([, value]) => value != null),
  ) as CSSProperties;
  // Variables and color-scheme set in `style` change the theme too, so
  // popups in a portal get them. Other styles, like padding, stay here.
  const overrides = JSON.stringify(
    Object.entries(ownStyle).filter(
      ([key]) => key.startsWith('--') || key === 'colorScheme',
    ),
  );
  const themeStyle = useMemo(
    () =>
      ({
        ...getThemeStyle(theme),
        // Scroll bars and native inputs follow the theme.
        colorScheme: isDarkTheme(theme) ? 'dark' : 'light',
        ...Object.fromEntries(JSON.parse(overrides)),
      }) as CSSProperties,
    [theme, overrides],
  );
  // `[data-mode='dark']` styles rely on the flipped gray scale where gray-05
  // is dark. A dark theme that keeps light grays stays `light` so Modal does
  // not paint a light background under light text. ThemeProvider does the
  // same check.
  const mode: 'dark' | 'light' =
    isDarkTheme(theme) &&
    isDarkTheme({
      tokens: {
        ...theme.tokens,
        colors: {
          ...theme.tokens.colors,
          surface: theme.tokens.colors.gray['05'],
        },
      },
    })
      ? 'dark'
      : 'light';
  // A popup in a portal is next to the Modal or page it is in, not inside
  // the scope. It stacks by their z-index scale, so it is not put behind a
  // Modal when the scope's theme has a lower scale.
  const scope = useMemo(
    () => ({
      className: styles.themeScope,
      style: Object.fromEntries(
        Object.entries(themeStyle).filter(
          ([key]) => !key.startsWith('--z-index-'),
        ),
      ) as CSSProperties,
      mode,
    }),
    [themeStyle, mode],
  );
  return (
    <ThemeScopeContext value={scope}>
      <ListGroupAppearanceContext
        value={(theme.tokens as ThemeDefinition).listGroup?.appearance}
      >
        <Component
          {...props}
          data-mode={mode}
          className={cx(scope.className, className)}
          style={{ ...themeStyle, ...ownStyle }}
        />
      </ListGroupAppearanceContext>
    </ThemeScopeContext>
  );
});
