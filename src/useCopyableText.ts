import { useCallback, useEffect, useRef, useState } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

const COPIED_DURATION = 1000;
// Copy buttons in the same document share a clipboard. Only the latest
// write may retry with execCommand if the browser rejects it later.
const latestWrite = new WeakMap<Document, symbol>();

function findModalDialog(): Element | null {
  try {
    return document.querySelector('dialog[open]:modal');
  } catch {
    return null;
  }
}

// The clipboard API is missing on plain http and in some browsers, and can
// be blocked. Fall back to the older copy command.
async function copyText(
  value: string,
  current: () => boolean,
): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // A late rejection must not overwrite a newer copy with the old text.
    if (!current()) {
      return false;
    }
  }

  const activeElement = document.activeElement as
    | (Element & Partial<Pick<HTMLElement, 'focus'>>)
    | null;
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
      activeElement.focus?.({ preventScroll: true });
    }
  }
}

/**
 * Copies `value` to the clipboard. `isCopied` is true for a moment after
 * the text was copied, and stays false when copying failed.
 */
export function useCopyableText(value: string) {
  const latest = useRef<symbol | null>(null);
  // A new success restarts the timer even for the same text.
  const [success, setSuccess] = useState<{ value: string } | null>(null);
  if (success && success.value !== value) {
    setSuccess(null);
  }

  useSafeLayoutEffect(
    () => () => {
      latest.current = null;
    },
    [value],
  );

  useEffect(() => {
    if (!success) {
      return;
    }
    const timeout = setTimeout(() => setSuccess(null), COPIED_DURATION);
    return () => clearTimeout(timeout);
  }, [success]);

  const onCopy = useCallback(async () => {
    const attempt = Symbol();
    latest.current = attempt;
    latestWrite.set(document, attempt);
    const current = () =>
      attempt === latest.current && latestWrite.get(document) === attempt;
    const copied = await copyText(value, current);
    if (current()) {
      setSuccess(copied ? { value } : null);
    }
    return copied;
  }, [value]);

  return { isCopied: success != null, onCopy };
}
