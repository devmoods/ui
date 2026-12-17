import { type RefObject, use, useEffect, useEffectEvent } from 'react';

import { ViewActiveContext } from './viewActiveContext';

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
   * Only keys pressed while focus is inside this element, read at each
   * key. Default: the whole page.
   */
  target?: RefObject<HTMLElement | null>;
  /**
   * Skip keys pressed in an `<input>` (also a checkbox or radio),
   * `<textarea>`, `<select>` or editable content. Default: `true`.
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

// Open modals: a native <dialog> (checked with :modal), aria-modal, the
// modals of this library, and other Ariakit modals in their own portal.
const MODAL =
  'dialog[open], [aria-modal="true"], [data-dmk-modal][data-open], [data-dialog][data-dialog-portal][data-open]';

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
  // AltGr on Windows and Linux sets Ctrl and Alt too, to type a character.
  const altGraph =
    event.ctrlKey && event.altKey && event.getModifierState('AltGraph');

  // A character like `?`, `/` or `1`: the layout decides if it needs Shift,
  // or Option on a Mac, or AltGr. So those only count when the hotkey
  // names them. A letter, in any alphabet, needs the exact modifiers.
  if (key === wanted && wanted.length === 1 && !/[\p{L} ]/u.test(wanted)) {
    return (
      (!hotkey.shift || event.shiftKey) &&
      (!hotkey.alt || event.altKey) &&
      event.metaKey === meta &&
      (event.ctrlKey && !altGraph) === ctrl
    );
  }
  // AltGr typed another character, like `@` on a German Q key. That is
  // typing, not Ctrl+Alt+Q.
  if (altGraph) {
    return false;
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
  // Every input: Space toggles a checkbox and arrows move in a radio group.
  return editable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(field.tagName);
}

function isModalDialog(element: Element) {
  try {
    return element.matches('dialog:modal');
  } catch {
    // A browser that does not know :modal.
    return false;
  }
}

function isOpenModal(node: EventTarget) {
  const element = node as Element;
  if (element.nodeType !== 1 || !element.matches(MODAL)) {
    return false;
  }
  if (element.tagName === 'DIALOG') {
    return isModalDialog(element);
  }
  // A closed one can stay in the page, hidden or with display: none.
  return typeof element.checkVisibility === 'function'
    ? element.checkVisibility()
    : !element.closest('[hidden]');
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
 * open, only hooks with a `target` inside it run. In a covered view of a
 * `MobileNavigationStack`, it waits.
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

  // A view covered by another in a MobileNavigationStack waits.
  const viewActive = use(ViewActiveContext);
  const listening = enabled && viewActive !== false;
  const scoped = target != null;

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
    // Match first, so typing does not query the page at each key.
    const apple = isApple();
    const text = list.find((item) => {
      const hotkey = parse(item);
      return hotkey != null && matches(hotkey, event, apple);
    });
    if (text == null) {
      return;
    }
    // Also through open shadow roots: the first one is the real element.
    const path = event.composedPath();
    const origin = path[0] as Element | undefined;
    if (ignoreInputs && origin?.nodeType === 1 && isTextField(origin)) {
      return;
    }
    const modal = path.findIndex(isOpenModal);
    if (target) {
      // Only inside the target, and the target inside the modal around
      // the key, so a panel does not act behind its own dialog.
      const place = target.current ? path.indexOf(target.current) : -1;
      if (place === -1 || (modal !== -1 && place > modal)) {
        return;
      }
    } else if (
      modal !== -1 ||
      Array.from(document.querySelectorAll(MODAL)).some(isOpenModal)
    ) {
      return;
    }
    if (preventDefault) {
      event.preventDefault();
    }
    callback(event, text);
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
    if (!listening) {
      return;
    }
    // React handles keys on its root, inside the document. A hook with a
    // target listens on the document, so a child's onKeyDown that prevents
    // the key goes first. Page hooks listen on the window, after the
    // targets and after components that listen on the document, like a
    // popup that closes on Escape.
    const node: Document | Window = scoped ? document : window;
    const listener = (event: Event) => onKeyDown(event as KeyboardEvent);
    node.addEventListener('keydown', listener);
    return () => node.removeEventListener('keydown', listener);
  }, [listening, scoped]);
}
