import { type Theme } from './theme';
import { flatten } from './utils';

/**
 * The CSS variables of a theme, without the `--`. A theme made before
 * `activeText` gets its primary color there, so in a `ThemeScope` it does
 * not take the active text color of the theme around it.
 */
export function getThemeVariables(
  theme: Theme,
): Record<string, string | number | boolean> {
  const variables: Record<string, string | number | boolean> =
    Object.fromEntries(
      Object.entries(flatten(theme.tokens as any)).filter(
        ([, token]) => token != null,
      ),
    );
  variables['colors-active-text'] ??= 'var(--colors-primary)';
  return variables;
}
