import { type RefObject, useEffect, useEffectEvent } from 'react';

export interface UseHotkeysOptions {
  /** `false` removes the listener. Default: `true`. */
  enabled?: boolean;
  /**
   * Stop what the browser does with the key, like the save dialog for
   * `mod+s`, or a `/` typed into the search field the shortcut focuses.
   * Default: `true`.
   */
  preventDefault?: boolean;
  /**
   * Only keys pressed inside this element. It must be rendered when the
   * hook starts listening. Default: the whole page.
   */
  target?: RefObject<HTMLElement | null>;
  /**
   * Skip keys typed in a text field, `<select>` or editable content.
   * Default: `true`.
   */
  ignoreInputs?: boolean;
  /** Also run while the key is held down. Default: `false`. */
  repeat?: boolean;
}

interface Hotkey {
  text: string;
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  mod: boolean;
}

const MODIFIERS: Record<string, 'ctrl' | 'meta' | 'alt' | 'shift' | 'mod'> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
  mod: 'mod',
};

const ALIASES: Record<string, string> = {
  esc: 'escape',
  space: ' ',
  plus: '+',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
  return: 'enter',
};

// Input types the user does not type text in.
const NOT_TEXT = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'reset',
  'submit',
]);

function parse(text: string): Hotkey | null {
  const hotkey: Hotkey = {
    text,
    key: '',
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
    mod: false,
  };
  for (const part of text.trim().toLowerCase().split('+')) {
    const name = part.trim();
    const modifier = MODIFIERS[name];
    if (modifier) {
      hotkey[modifier] = true;
    } else if (name === '' || hotkey.key) {
      // `ctrl+`, `a+b`, or an empty string.
      return null;
    } else {
      hotkey.key = ALIASES[name] ?? name;
    }
  }
  return hotkey.key ? hotkey : null;
}

// Like Ariakit, so its shortcuts and the app's agree. Not userAgentData:
// device emulation in tests changes it, but not the keyboard. iPadOS says
// it is a Mac.
function isApple() {
  return /mac|iphone|ipad|ipod/i.test(navigator.platform);
}

function matches(hotkey: Hotkey, event: KeyboardEvent, apple: boolean) {
  const ctrl = hotkey.ctrl || (hotkey.mod && !apple);
  const meta = hotkey.meta || (hotkey.mod && apple);
  // Chrome sends a keydown without `key` for autofill.
  const key = event.key?.toLowerCase() ?? '';
  const wanted = hotkey.key;
  const isAscii = (value: string) => /^[a-z0-9]$/.test(value);

  // A character like `?`, `/` or `1`: the layout decides if it needs Shift,
  // or Option on a Mac, or AltGr (which also sets Ctrl) on Windows. So
  // those only count when the hotkey names them.
  if (key === wanted && wanted.length === 1 && !/[a-z ]/.test(wanted)) {
    const altGraph = event.getModifierState('AltGraph');
    return (
      (!hotkey.shift || event.shiftKey) &&
      (!hotkey.alt || event.altKey) &&
      event.metaKey === meta &&
      (event.ctrlKey && !altGraph) === ctrl
    );
  }

  if (
    event.ctrlKey !== ctrl ||
    event.metaKey !== meta ||
    event.altKey !== hotkey.alt ||
    event.shiftKey !== hotkey.shift
  ) {
    return false;
  }
  if (key === wanted) {
    return true;
  }
  // A modifier or the layout changed the character: Option+K types `˚` on
  // a Mac, Shift+1 types `!`, and a Russian layout types `л`. Then use the
  // place of the key. A layout with Latin letters, like Dvorak, uses `key`.
  if (isAscii(wanted) && !isAscii(key)) {
    return (
      event.code ===
      (/[0-9]/.test(wanted) ? `Digit${wanted}` : `Key${wanted.toUpperCase()}`)
    );
  }
  return false;
}

function isTextField(element: Element) {
  const field = element as HTMLElement;
  // jsdom has no isContentEditable.
  const editable =
    typeof field.isContentEditable === 'boolean'
      ? field.isContentEditable
      : field.closest(
          '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]',
        ) != null;
  if (editable || field.tagName === 'TEXTAREA' || field.tagName === 'SELECT') {
    return true;
  }
  return (
    field.tagName === 'INPUT' && !NOT_TEXT.has((field as HTMLInputElement).type)
  );
}

function isModalDialog(element: Element) {
  try {
    return element.matches('dialog:modal');
  } catch {
    // A browser that does not know :modal.
    return false;
  }
}

/**
 * A modal is open: a native `<dialog>` from `showModal()`, an element with
 * `aria-modal="true"`, or a `Modal`, which makes the page around it inert.
 */
function isModalOpen(doc: Document) {
  for (const element of doc.querySelectorAll(
    'dialog[open], [aria-modal="true"]',
  )) {
    if (
      element.tagName === 'DIALOG'
        ? isModalDialog(element)
        : !element.closest('[hidden]')
    ) {
      return true;
    }
  }
  return Array.from(doc.body.children).some((child) =>
    child.hasAttribute('inert'),
  );
}

/**
 * Runs `callback` when the user presses a keyboard shortcut, like
 * `mod+k` (⌘K on a Mac and iPad, Ctrl+K elsewhere), `shift+?`, `/` or
 * `escape`. Give an array for more than one. The callback gets the event
 * and the hotkey that matched, as written.
 *
 * ```tsx
 * useHotkeys('mod+k', () => setOpen(true), { ignoreInputs: false });
 * useHotkeys('/', () => searchRef.current?.focus());
 * ```
 *
 * A key that a component already handled (`event.defaultPrevented`) or
 * that is part of an input method (IME) does not count. While a modal is
 * open, only hooks with a `target` inside it run.
 */
export function useHotkeys(
  keys: string | readonly string[],
  callback: (event: KeyboardEvent, hotkey: string) => void,
  {
    enabled = true,
    preventDefault = true,
    target,
    ignoreInputs = true,
    repeat = false,
  }: UseHotkeysOptions = {},
): void {
  const list = typeof keys === 'string' ? [keys] : keys;
  // By content, so an inline array does not start a new listener.
  const keysKey = list.join('\n');

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      // Safari ends a composition with a keydown that only has keyCode 229.
      // oxlint-disable-next-line typescript/no-deprecated
      event.keyCode === 229 ||
      (event.repeat && !repeat)
    ) {
      return;
    }
    // The element in a shadow root, not its host.
    const origin = event.composedPath()[0] as Element | undefined;
    const element = origin?.nodeType === 1 ? origin : null;
    if (ignoreInputs && element && isTextField(element)) {
      return;
    }
    if (!target && isModalOpen(document)) {
      return;
    }
    const apple = isApple();
    for (const text of list) {
      const hotkey = parse(text);
      if (hotkey && matches(hotkey, event, apple)) {
        if (preventDefault) {
          event.preventDefault();
        }
        callback(event, text);
        return;
      }
    }
  });

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      for (const text of keysKey.split('\n')) {
        if (!parse(text)) {
          // oxlint-disable-next-line no-console
          console.warn(
            `@devmoods/ui: useHotkeys: "${text}" is not a hotkey. Write it like "mod+k" or "shift+?", and "plus" for the + key.`,
          );
        }
      }
    }
  }, [keysKey]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    // On window, so components that handle the key on the document, like
    // a popup that closes on Escape, go first and can prevent it.
    const element: HTMLElement | Window | null = target
      ? target.current
      : window;
    if (!element) {
      if (process.env.NODE_ENV !== 'production') {
        // oxlint-disable-next-line no-console
        console.warn(
          '@devmoods/ui: useHotkeys: `target.current` is null, so no keys are heard. Render the element before the hook starts listening.',
        );
      }
      return;
    }
    const listener = (event: Event) => onKeyDown(event as KeyboardEvent);
    element.addEventListener('keydown', listener);
    return () => element.removeEventListener('keydown', listener);
  }, [enabled, target]);
}
