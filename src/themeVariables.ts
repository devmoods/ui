import { type Theme } from './theme';
import { flatten } from './utils';

/**
 * The CSS variables of a theme, without the `--`. A theme made before
 * `activeText` gets its primary color there, so in a `ThemeScope` it does
 * not take the active text color of the theme around it.
 */
export function getThemeVariables(
  // oxlint-disable-next-line typescript/no-explicit-any -- `unknown` does not take an interface
  theme: Pick<Theme, 'tokens'> | { tokens: Record<string, any> },
): Record<string, string | number | boolean> {
  const variables: Record<string, string | number | boolean> =
    Object.fromEntries(
      Object.entries(flatten(theme.tokens as Record<string, object>)).filter(
        ([, token]) => token != null,
      ),
    );
  variables['typography-scale'] ??= 1;
  for (const name of ['link', 'danger', 'warning', 'success', 'info']) {
    variables[`colors-${name}-text`] ??= 'var(--colors-primary-text)';
  }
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
  variables['button-pressed-scale'] ??= 'initial';
  variables['button-text-decoration'] ??= 'initial';
  variables['list-group-radius'] ??= 'initial';
  variables['mobile-page-background'] ??= 'initial';
  for (const name of dropdownMenuVariables) {
    variables[name] ??= 'initial';
  }
  // A MobilePage sets it. A ThemeScope in the page has other grays.
  variables['mobile-page-muted'] ??= 'initial';
  // A nested theme without a SegmentedControl look gets the default look,
  // not the one of the theme around it.
  for (const name of segmentedControlVariables) {
    variables[name] ??= 'initial';
  }
  return variables;
}

/**
 * Every token of `dropdownMenu` as a variable name. `initial` makes `var()`
 * in DropdownMenu.module.scss use its default.
 */
const dropdownMenuVariables = [
  'radius',
  'shadow',
  'item-padding',
  'item-font-size',
  'item-focus-shadow',
  'item-active-background',
  'item-active-font-weight',
  'item-active-danger-text',
].map((name) => `dropdown-menu-${name}`);

/**
 * Every token of `SegmentedControlTokens` as a variable name. `initial`
 * makes `var()` in SegmentedControl.module.scss use its default.
 */
export const segmentedControlVariables = [
  'background',
  'shadow',
  'radius',
  'inset',
  'height-s',
  'height-m',
  'font-size-s',
  'font-size-m',
  'font-weight',
  'letter-spacing',
  'padding-inline',
  'flex',
  'text',
  'checked-background',
  'checked-text',
  'checked-shadow',
  'checked-font-weight',
  'count-background',
  'count-text',
  'count-font-size',
  'count-font-weight',
  'count-padding',
  'count-min-width',
].map((name) => `segmented-control-${name}`);
