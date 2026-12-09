import { useCallback, useEffect, useState } from 'react';

const COPIED_DURATION = 1000;

function findModalDialog(): Element | null {
  try {
    return document.querySelector('dialog[open]:modal');
  } catch {
    return null;
  }
}

// The clipboard API is missing on plain http and in some browsers, and can
// be blocked. Fall back to the older copy command.
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Try the fallback below.
  }

  const activeElement =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  // Inside a native modal <dialog>, document.body is inert so a textarea
  // appended to body cannot be selected. Append inside the open dialog instead.
  const container =
    activeElement?.closest('dialog[open]') ??
    findModalDialog() ??
    document.body;

  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  container.appendChild(textarea);
  textarea.select();
  try {
    // oxlint-disable-next-line typescript/no-deprecated -- the fallback for old browsers
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
    if (activeElement?.isConnected) {
      activeElement.focus({ preventScroll: true });
    }
  }
}

/**
 * Copies `value` to the clipboard. `isCopied` is true for a moment after
 * the text was copied, and stays false when copying failed.
 */
export function useCopyableText(value: string) {
  const [isCopied, setIsCopied] = useState(false);
  // Counts successful copies, so a new copy restarts the timeout even when
  // `isCopied` is already true.
  const [copyCount, setCopyCount] = useState(0);

  useEffect(() => {
    if (!isCopied) {
      return;
    }
    const timeout = setTimeout(() => setIsCopied(false), COPIED_DURATION);
    return () => clearTimeout(timeout);
  }, [isCopied, copyCount]);

  const onCopy = useCallback(async () => {
    const copied = await copyText(value);
    setIsCopied(copied);
    if (copied) {
      setCopyCount((count) => count + 1);
    }
    return copied;
  }, [value]);

  return { isCopied, onCopy };
}
