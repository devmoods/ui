import { type Theme } from './theme';
import { flatten } from './utils';

/**
 * The CSS variables of a theme, without the `--`. A theme made before
 * `activeText` gets its primary color there, so in a `ThemeScope` it does
 * not take the active text color of the theme around it.
 */
export function getThemeVariables(
  theme: Pick<Theme, 'tokens'> | { tokens: Record<string, any> },
): Record<string, string | number | boolean> {
  const variables: Record<string, string | number | boolean> =
    Object.fromEntries(
      Object.entries(flatten(theme.tokens as any)).filter(
        ([, token]) => token != null,
      ),
    );
  variables['colors-active-text'] ??= 'var(--colors-primary)';
  variables['colors-selection-background'] ??= 'var(--colors-primary)';
  variables['colors-selection-text'] ??= 'var(--colors-on-primary)';
  // Keep decorations out of nested themes, including older saved themes.
  // 'initial' makes var() use the Hero's own tint or surface in the nested scope.
  variables['theme-body-background'] ??= 'initial';
  variables['theme-hero-background'] ??= 'initial';
  variables['theme-hero-title-weight'] ??= 'initial';
  variables['button-contained-shadow'] ??= 'none';
  variables['button-contained-active-shadow'] ??= 'none';
  return variables;
}
