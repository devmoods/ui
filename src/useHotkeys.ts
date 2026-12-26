import { type RefObject, use, useEffect, useEffectEvent } from 'react';

import { ViewActiveContext } from './viewActiveContext';

export interface UseHotkeysOptions {
  /** `false` removes the listener. Default: `true`. */
  enabled?: boolean;
  /**
   * Stop what the browser does with the key, like the save dialog for
   * `mod+s`, or a `/` typed into the search field the shortcut focuses.
   * Also for as long as the key is held. Default: `true`.
   */
  preventDefault?: boolean;
  /**
   * Only keys pressed while focus is inside this element, read at each
   * key. Default: the whole page.
   */
  target?: RefObject<HTMLElement | null>;
  /**
   * Skip keys pressed in an `<input>` (also a checkbox or radio),
   * `<textarea>`, `<select>`, editable content, or inside a shadow root,
   * where a web component handles its own keys. Default: `true`.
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
    const modifier = Object.hasOwn(MODIFIERS, name)
      ? MODIFIERS[name]
      : undefined;
    if (modifier) {
      hotkey[modifier] = true;
    } else if (name === '' || hotkey.key) {
      // `ctrl+`, `a+b`, or an empty string.
      return null;
    } else {
      hotkey.key = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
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
  // AltGr types a character on Windows and Linux, and sets Ctrl and Alt
  // too in most browsers. Firefox can also say AltGraph without them, and
  // on a Mac for Option, which is Alt there.
  const altGraph = !apple && event.getModifierState('AltGraph');

  // A character like `?`, `/` or `1`: the layout decides if it needs Shift,
  // or Option on a Mac, or AltGr. So those only count when the hotkey
  // names them. A letter, in any alphabet, needs the exact modifiers.
  if (key === wanted && wanted.length === 1 && !/[\p{L} ]/u.test(wanted)) {
    return (
      (!hotkey.shift || event.shiftKey) &&
      (apple || altGraph
        ? !hotkey.alt || event.altKey
        : event.altKey === hotkey.alt) &&
      event.metaKey === meta &&
      (event.ctrlKey && !altGraph) === ctrl
    );
  }
  // AltGr typed another character, like `@` on a German Q key. That is
  // typing, not Ctrl+Alt+Q or Q. Some browsers also say AltGraph for a
  // plain Ctrl+Alt, so the same letter still counts.
  if (altGraph && key !== wanted) {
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
    // A French layout has the comma on the M key, and Dvorak has it on W.
    // The user pressed a comma, not that letter. Digits are different: a
    // French layout types them with Shift. So is Option on a Mac, which can
    // type a `@` for L.
    const typed = !(apple && event.altKey) && /^[!-~]$/.test(key);
    if (typed && /[a-z]/.test(wanted)) {
      return false;
    }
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

/** Follow the displayed tree, including slotted content in a modal. */
function isWithin(node: Node, ancestor: Element) {
  for (
    let current: Node | null = node;
    current;
    current =
      (current as Element).assignedSlot ??
      current.parentNode ??
      (current as ShadowRoot).host ??
      null
  ) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
}

/**
 * The open modals that are not covered by another: in the event path,
 * which sees shadow roots, and in the page, where focus can be outside the
 * modal (a Picker sheet leaves it on the field). A modal behind a `Modal`
 * is inert.
 */
function openModals(path: EventTarget[]) {
  const found = new Set(path.filter(isOpenModal) as Element[]);

  for (const element of document.querySelectorAll(MODAL)) {
    if (isOpenModal(element)) {
      found.add(element);
    }
  }
  return [...found].filter((element) => !element.closest('[inert]'));
}

interface Listener {
  /** The target of a scoped hook, or `undefined` for a page hook. */
  target: () => Element | null | undefined;
  handle: (event: KeyboardEvent, path: EventTarget[]) => void;
}

const listeners = new Set<Listener>();

// The keys that are held after a hook stopped what the browser does with them.
const stoppedKeys = new Set<string>();

const keyId = (event: KeyboardEvent) => event.code || event.key;

/**
 * Listens on the window while there is a hook, and until the stopped keys are
 * released, as a hook can go away or be turned off by its own key.
 */
function updateWindow() {
  const isNeeded = listeners.size > 0 || stoppedKeys.size > 0;
  const update = isNeeded ? 'addEventListener' : 'removeEventListener';
  // Adding the same function again does nothing.
  window[update]('keydown', dispatch);
  window[update]('keyup', onKeyUp);
  window[update]('blur', onWindowBlur);
}

// On a Mac, no keyup comes for a key released while Command is held. So the
// next press of the key is also a release, in `dispatch`.
function onKeyUp(event: Event) {
  stoppedKeys.delete(keyId(event as KeyboardEvent));
  updateWindow();
}

// The key can be released in another window.
function onWindowBlur() {
  stoppedKeys.clear();
  updateWindow();
}

/**
 * One listener on the window for every hook. The window is after React's
 * onKeyDown on its root and after components that listen on the document,
 * like a popup that closes on Escape. Then the hooks with a target run,
 * the deepest target first, and last the hooks for the whole page.
 */
function dispatch(event: Event) {
  // Chrome sends a plain Event named keydown when the user picks an
  // autofill suggestion. It has no key and no getModifierState.
  if (typeof (event as KeyboardEvent).getModifierState !== 'function') {
    return;
  }
  const keyEvent = event as KeyboardEvent;
  if (!keyEvent.repeat) {
    stoppedKeys.delete(keyId(keyEvent));
  }
  const path = event.composedPath();
  const ranked: [Listener, number][] = [];

  for (const listener of listeners) {
    const target = listener.target();
    const place = target === undefined ? path.length : path.indexOf(target!);
    if (place !== -1) {
      ranked.push([listener, place]);
    }
  }
  ranked.sort((a, b) => a[1] - b[1]);
  for (const [listener] of ranked) {
    // A callback can stop another hook.
    if (listeners.has(listener)) {
      listener.handle(keyEvent, path);
    }
  }
  // Still the same press, also when it opened a modal, moved focus out of the
  // target or turned off its hook. Else a held `/` is typed into the field it
  // gave focus to.
  if (keyEvent.repeat && stoppedKeys.has(keyId(keyEvent))) {
    event.preventDefault();
  }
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
 * that is part of an input method (IME) does not count. Hooks with a
 * `target` run before hooks for the whole page, the deepest target first.
 * While a modal is open, only hooks with a `target` inside it run. In a
 * covered view of a `MobileNavigationStack`, it waits.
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
  const keysKey = list.length ? list.join('\n') : null;

  // A view covered by another in a MobileNavigationStack waits.
  const viewActive = use(ViewActiveContext);
  const listening = enabled && viewActive !== false && keysKey != null;
  const scoped = target != null;

  const getTarget = useEffectEvent(() => target?.current ?? undefined);
  const onKeyDown = useEffectEvent(
    (event: KeyboardEvent, path: EventTarget[]) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        // Safari ends a composition with a keydown that only has keyCode
        // 229.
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
      const origin = path[0] as Element | undefined;
      if (
        ignoreInputs &&
        origin?.nodeType === 1 &&
        (isTextField(origin) ||
          (origin.getRootNode() as Partial<ShadowRoot>).host != null)
      ) {
        return;
      }
      const modals = openModals(path);
      // A target must be inside every open modal, so a panel does not act
      // behind its own dialog or a sheet opened from it. A page hook waits
      // for all of them.
      const element = target?.current;
      if (element ? modals.some((m) => !isWithin(element, m)) : modals.length) {
        return;
      }
      if (preventDefault) {
        event.preventDefault();
        stoppedKeys.add(keyId(event));
      }
      callback(event, text);
    },
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && keysKey != null) {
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
    const listener: Listener = {
      // `null` for a target that is not rendered: it hears nothing.
      target: scoped ? () => getTarget() ?? null : () => undefined,
      handle: (event, path) => onKeyDown(event, path),
    };
    listeners.add(listener);
    updateWindow();
    return () => {
      listeners.delete(listener);
      updateWindow();
    };
  }, [listening, scoped]);
}
