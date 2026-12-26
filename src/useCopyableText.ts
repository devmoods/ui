import { useCopyFeedback } from './useCopyFeedback';

/**
 * Copies `value` to the clipboard. `isCopied` is true for a moment after
 * the text was copied, and stays false when copying failed.
 */
export function useCopyableText(value: string) {
  const { isCopied, onCopy } = useCopyFeedback(value);
  return { isCopied, onCopy };
}
