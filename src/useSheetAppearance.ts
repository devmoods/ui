import { useTheme } from './theme';

/**
 * The look of a bottom sheet. `native` is like in an iOS app: round
 * corners at the top, a title to the left and a close button on a soft
 * circle.
 */
export type SheetAppearance = 'default' | 'native';

/** The look from the prop, or else from `sheet.appearance` in the theme. */
export function useSheetAppearance(appearance?: SheetAppearance) {
  // Older themes, and themes made without it, have no `sheet`.
  const { sheet } = useTheme().theme.tokens as {
    sheet?: { appearance?: SheetAppearance };
  };
  return appearance ?? sheet?.appearance ?? 'default';
}
