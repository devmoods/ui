import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, type RefObject, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MobileNavigationStack } from './MobileNavigationStack';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { Tooltip } from './Tooltip';
import { useHotkeys, type UseHotkeysOptions } from './useHotkeys';

function setPlatform(value: string) {
  Object.defineProperty(navigator, 'platform', {
    configurable: true,
    get: () => value,
  });
}

afterEach(() => {
  // Back to jsdom's own value.
  delete (navigator as { platform?: string }).platform;
  vi.restoreAllMocks();
});

function Shortcut({
  keys,
  callback,
  options,
  children,
}: {
  keys: string | string[];
  callback: (event: KeyboardEvent, hotkey: string) => void;
  options?: UseHotkeysOptions;
  children?: ReactNode;
}) {
  useHotkeys(keys, callback, options);
  return <>{children}</>;
}

function setup(
  keys: string | string[],
  options?: UseHotkeysOptions,
  children?: ReactNode,
) {
  const callback = vi.fn();
  const view = render(
    <Shortcut keys={keys} callback={callback} options={options}>
      {children}
    </Shortcut>,
  );
  return { callback, ...view };
}

const send =
  (type: 'keydown' | 'keyup') =>
  (init: KeyboardEventInit, target: EventTarget = document.body) => {
    const event = new KeyboardEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    });
    act(() => {
      target.dispatchEvent(event);
    });
    return event;
  };

const press = send('keydown');
const release = send('keyup');

// The keys that are held are the same for all hooks.
afterEach(() => {
  window.dispatchEvent(new Event('blur'));
});

describe('useHotkeys', () => {
  it('runs the callback for a key, with the event and the hotkey', async () => {
    const user = userEvent.setup();
    const { callback } = setup(['g', 'shift+?']);

    await user.keyboard('g');

    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0][1]).toBe('g');
    expect(callback.mock.calls[0][0]).toBeInstanceOf(KeyboardEvent);

    await user.keyboard('h');

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('maps mod to Meta on Apple platforms and Ctrl elsewhere', () => {
    setPlatform('MacIntel');
    const { callback } = setup('mod+k');
    press({ key: 'k', ctrlKey: true });

    expect(callback).not.toHaveBeenCalled();

    press({ key: 'k', metaKey: true });

    expect(callback).toHaveBeenCalledTimes(1);

    setPlatform('iPhone');
    press({ key: 'k', metaKey: true });

    expect(callback).toHaveBeenCalledTimes(2);

    setPlatform('Win32');
    press({ key: 'k', metaKey: true });

    expect(callback).toHaveBeenCalledTimes(2);

    press({ key: 'k', ctrlKey: true });

    expect(callback).toHaveBeenCalledTimes(3);

    // Both modifiers is another shortcut.
    press({ key: 'k', ctrlKey: true, metaKey: true });

    expect(callback).toHaveBeenCalledTimes(3);
  });

  it('reads navigator.platform, not userAgentData', () => {
    // Playwright's "Desktop Chrome" on a Mac says Windows here, but the
    // keyboard is a Mac keyboard.
    setPlatform('MacIntel');
    Object.defineProperty(navigator, 'userAgentData', {
      configurable: true,
      value: { platform: 'Windows' },
    });
    try {
      const { callback } = setup('mod+s');
      press({ key: 's', metaKey: true });

      expect(callback).toHaveBeenCalledTimes(1);
    } finally {
      delete (navigator as { userAgentData?: unknown }).userAgentData;
    }
  });

  it('needs the exact modifiers for letters and named keys', () => {
    const { callback } = setup(['ctrl+shift+p', 'alt+enter', 'a']);
    press({ key: 'P', ctrlKey: true, shiftKey: true });

    expect(callback).toHaveBeenLastCalledWith(
      expect.any(KeyboardEvent),
      'ctrl+shift+p',
    );

    press({ key: 'p', ctrlKey: true });
    press({ key: 'Enter' });
    press({ key: 'A', shiftKey: true });
    press({ key: 'a', altKey: true });

    expect(callback).toHaveBeenCalledTimes(1);

    press({ key: 'Enter', altKey: true });
    press({ key: 'a' });

    expect(callback).toHaveBeenCalledTimes(3);
  });

  it('matches without case, and with names for keys', () => {
    const { callback } = setup([
      'Mod+K',
      'esc',
      'space',
      'plus',
      'up',
      'del',
      'return',
    ]);
    setPlatform('Win32');
    press({ key: 'k', ctrlKey: true });
    press({ key: 'Escape' });
    press({ key: ' ' });
    press({ key: '+', shiftKey: true });
    press({ key: 'ArrowUp' });
    press({ key: 'Delete' });
    press({ key: 'Enter' });

    expect(callback.mock.calls.map((call) => call[1])).toEqual([
      'Mod+K',
      'esc',
      'space',
      'plus',
      'up',
      'del',
      'return',
    ]);

    // Space is a key, not a character: Shift+Space is another shortcut.
    press({ key: ' ', shiftKey: true });

    expect(callback).toHaveBeenCalledTimes(7);
  });

  it('lets the layout decide Shift, Option and AltGr for characters', () => {
    const { callback } = setup(['?', '/', '@', 'ctrl+/']);
    // US: Shift+/ types ?. Norwegian: Shift+7 types /.
    press({ key: '?', shiftKey: true });
    press({ key: '/', shiftKey: true, code: 'Digit7' });
    // Norwegian Mac: Option+2. Norwegian Windows: AltGr+2 sets Ctrl and Alt.
    setPlatform('MacIntel');
    press({ key: '@', altKey: true });
    setPlatform('Win32');
    press({
      key: '@',
      ctrlKey: true,
      altKey: true,
      modifierAltGraph: true,
    } as KeyboardEventInit);

    expect(callback.mock.calls.map((call) => call[1])).toEqual([
      '?',
      '/',
      '@',
      '@',
    ]);

    // Ctrl and Meta still count.
    press({ key: '@', ctrlKey: true, altKey: true });
    press({ key: '/', metaKey: true });
    press({ key: '/', ctrlKey: true });

    expect(callback.mock.calls.map((call) => call[1])).toEqual([
      '?',
      '/',
      '@',
      '@',
      'ctrl+/',
    ]);
  });

  it('treats AltGr as typing, not as Ctrl and Alt', () => {
    const altGrQ = {
      key: '@',
      code: 'KeyQ',
      ctrlKey: true,
      altKey: true,
      modifierAltGraph: true,
    } as KeyboardEventInit;
    const { callback, rerender } = setup(['ctrl+alt+q', 'q'], {
      ignoreInputs: false,
    });

    // German layout: AltGr+Q types @.
    expect(press(altGrQ).defaultPrevented).toBe(false);
    expect(callback).not.toHaveBeenCalled();

    // Ctrl+Alt+Q without AltGr is the shortcut.
    press({ key: 'q', code: 'KeyQ', ctrlKey: true, altKey: true });

    expect(callback).toHaveBeenCalledTimes(1);

    rerender(<Shortcut keys={['ctrl+alt+q', '@']} callback={callback} />);
    press(altGrQ);

    expect(callback).toHaveBeenLastCalledWith(expect.any(KeyboardEvent), '@');
  });

  it('treats AltGr as typing also without Ctrl and Alt, as Firefox can', () => {
    setPlatform('Win32');
    const altGrQ = {
      key: '@',
      code: 'KeyQ',
      modifierAltGraph: true,
    } as KeyboardEventInit;
    const { callback, rerender } = setup('q', { ignoreInputs: false });

    expect(press(altGrQ).defaultPrevented).toBe(false);
    expect(callback).not.toHaveBeenCalled();

    rerender(<Shortcut keys={['q', '@']} callback={callback} />);
    press(altGrQ);

    expect(callback).toHaveBeenLastCalledWith(expect.any(KeyboardEvent), '@');
  });

  it('still runs Ctrl+Alt+K when the browser says AltGraph for it', () => {
    setPlatform('Win32');
    const { callback } = setup('ctrl+alt+k');
    press({
      key: 'k',
      code: 'KeyK',
      ctrlKey: true,
      altKey: true,
      modifierAltGraph: true,
    } as KeyboardEventInit);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('keeps Option shortcuts on a Mac where Firefox says AltGraph', () => {
    setPlatform('MacIntel');
    const { callback } = setup('alt+k');
    press({
      key: '˚',
      code: 'KeyK',
      altKey: true,
      modifierAltGraph: true,
    } as KeyboardEventInit);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('needs the exact modifiers for letters in any alphabet', () => {
    const { callback } = setup(['ø', 'shift+ø']);
    press({ key: 'ø' });
    press({ key: 'Ø', shiftKey: true });

    expect(callback.mock.calls.map((call) => call[1])).toEqual([
      'ø',
      'shift+ø',
    ]);
  });

  it('needs Shift and Alt for a character when the hotkey names them', () => {
    const { callback } = setup(['shift+?', 'alt+-']);
    press({ key: '?' });
    press({ key: '-' });

    expect(callback).not.toHaveBeenCalled();

    // Windows and Linux.
    press({ key: '?', shiftKey: true });
    press({ key: '-', altKey: true, code: 'Minus' });

    expect(callback).toHaveBeenCalledTimes(2);

    // A Mac types another character with Option, so `alt+-` does not run
    // there. The guide says so.
    press({ key: '–', altKey: true, code: 'Minus' });

    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('uses the place of a letter or digit when the character changed', () => {
    const { callback } = setup(['alt+k', 'shift+1', 'mod+1', 'ctrl+j']);
    setPlatform('Win32');
    // Option+K on a Mac.
    press({ key: '˚', altKey: true, code: 'KeyK' });
    // Shift+1 on a US layout.
    press({ key: '!', shiftKey: true, code: 'Digit1' });
    // A French layout types & on the 1 key.
    press({ key: '&', ctrlKey: true, code: 'Digit1' });
    // Russian layout.
    press({ key: 'о', ctrlKey: true, code: 'KeyJ' });

    expect(callback.mock.calls.map((call) => call[1])).toEqual([
      'alt+k',
      'shift+1',
      'mod+1',
      'ctrl+j',
    ]);

    // Dvorak types the letter on another key: the letter wins.
    press({ key: 'p', ctrlKey: true, code: 'KeyJ' });
    // A Dead key with the wrong place.
    press({ key: 'Dead', altKey: true, code: 'KeyE' });

    expect(callback).toHaveBeenCalledTimes(4);
  });

  it('does not take punctuation for the letter that has its place elsewhere', () => {
    const mute = vi.fn();
    const settings = vi.fn();
    render(
      <>
        <Shortcut keys={['m', 'mod+m']} callback={mute} />
        <Shortcut keys="mod+," callback={settings} />
      </>,
    );
    setPlatform('Win32');

    // A French layout has the comma on the M key.
    press({ key: ',', code: 'KeyM' });
    press({ key: ',', ctrlKey: true, code: 'KeyM' });

    expect(mute).not.toHaveBeenCalled();
    expect(settings).toHaveBeenCalledTimes(1);
  });

  it('uses the place of a letter when Option on a Mac types punctuation', () => {
    const { callback } = setup('alt+l');
    setPlatform('MacIntel');

    // A German layout.
    press({ key: '@', altKey: true, code: 'KeyL' });

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('prevents the default, unless told not to', () => {
    const { callback, rerender } = setup('/');

    expect(press({ key: '/' }).defaultPrevented).toBe(true);

    rerender(
      <Shortcut
        keys="/"
        callback={callback}
        options={{ preventDefault: false }}
      />,
    );

    expect(press({ key: '/' }).defaultPrevented).toBe(false);
    expect(callback).toHaveBeenCalledTimes(2);
    // A key that does not match is left alone.
    expect(press({ key: 'x' }).defaultPrevented).toBe(false);
  });

  it('runs one hook for a key, as the first one prevents the default', () => {
    const first = vi.fn();
    const second = vi.fn();
    render(
      <>
        <Shortcut keys="escape" callback={first} />
        <Shortcut keys="escape" callback={second} />
      </>,
    );
    press({ key: 'Escape' });

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('skips a key a component already handled', () => {
    const { callback } = setup(
      'escape',
      undefined,
      <button type="button" onKeyDown={(event) => event.preventDefault()}>
        Close
      </button>,
    );
    press({ key: 'Escape' }, screen.getByRole('button'));

    expect(callback).not.toHaveBeenCalled();
  });

  it('skips keys from an input method', () => {
    const { callback } = setup('enter');
    press({ key: 'Enter', isComposing: true });
    // oxlint-disable-next-line typescript/no-deprecated
    press({ key: 'Process', keyCode: 229 });
    // Safari ends composition with keyCode 229 and the real key.
    // oxlint-disable-next-line typescript/no-deprecated
    press({ key: 'Enter', keyCode: 229 });

    expect(callback).not.toHaveBeenCalled();

    press({ key: 'Enter' });

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('skips a held key, unless repeat is on', () => {
    const { callback, rerender } = setup('j');
    press({ key: 'j' });
    press({ key: 'j', repeat: true });

    expect(callback).toHaveBeenCalledTimes(1);

    rerender(
      <Shortcut keys="j" callback={callback} options={{ repeat: true }} />,
    );
    press({ key: 'j', repeat: true });

    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('keeps the browser from acting on a key that is held', () => {
    const { callback, rerender } = setup('space');
    press({ key: ' ', code: 'Space' });

    expect(
      press({ key: ' ', code: 'Space', repeat: true }).defaultPrevented,
    ).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);

    // Another key, held from before.
    expect(
      press({ key: 'x', code: 'KeyX', repeat: true }).defaultPrevented,
    ).toBe(false);

    rerender(
      <Shortcut
        keys="space"
        callback={callback}
        options={{ preventDefault: false }}
      />,
    );
    press({ key: ' ', code: 'Space' });

    expect(
      press({ key: ' ', code: 'Space', repeat: true }).defaultPrevented,
    ).toBe(false);
  });

  it('does not type a held key in the field the shortcut focuses', () => {
    setup(
      '/',
      undefined,
      <input aria-label="Search" onChange={() => undefined} />,
    );
    const field = screen.getByRole('textbox');
    press({ key: '/', code: 'Slash' });

    expect(
      press({ key: '/', code: 'Slash', repeat: true }, field).defaultPrevented,
    ).toBe(true);

    // A new press in the field is typing, also when it is held.
    expect(press({ key: '/', code: 'Slash' }, field).defaultPrevented).toBe(
      false,
    );
    expect(
      press({ key: '/', code: 'Slash', repeat: true }, field).defaultPrevented,
    ).toBe(false);
  });

  it('does not type a held key when focus leaves the target', () => {
    function Page() {
      const list = useRef<HTMLUListElement>(null);
      const search = useRef<HTMLInputElement>(null);
      useHotkeys('/', () => search.current?.focus(), { target: list });
      return (
        <>
          <ul ref={list} data-testid="list" />
          <input ref={search} aria-label="Search" />
        </>
      );
    }
    render(<Page />);
    const field = screen.getByRole('textbox');
    press({ key: '/', code: 'Slash' }, screen.getByTestId('list'));

    expect(field).toHaveFocus();
    expect(
      press({ key: '/', code: 'Slash', repeat: true }, field).defaultPrevented,
    ).toBe(true);

    // After a release, it is typed like any other key.
    release({ key: '/', code: 'Slash' }, field);

    expect(press({ key: '/', code: 'Slash' }, field).defaultPrevented).toBe(
      false,
    );
    expect(
      press({ key: '/', code: 'Slash', repeat: true }, field).defaultPrevented,
    ).toBe(false);
  });

  describe('a held key that turned its own shortcut off', () => {
    const slash = { key: '/', code: 'Slash' };
    const held = { ...slash, repeat: true };

    function Page({ preventDefault }: { preventDefault?: boolean }) {
      const [searching, setSearching] = useState(false);
      const search = useRef<HTMLInputElement>(null);
      useHotkeys(
        '/',
        () => {
          setSearching(true);
          search.current?.focus();
        },
        { enabled: !searching, preventDefault },
      );
      return <input ref={search} aria-label="Search" />;
    }

    it('is not typed, also not with another key', () => {
      render(<Page />);
      const field = screen.getByRole('textbox');

      expect(press(slash).defaultPrevented).toBe(true);
      expect(field).toHaveFocus();
      expect(press(held, field).defaultPrevented).toBe(true);

      press({ key: 'Shift', code: 'ShiftLeft', shiftKey: true }, field);

      expect(press(held, field).defaultPrevented).toBe(true);

      release({ key: 'Shift', code: 'ShiftLeft' }, field);

      expect(press(held, field).defaultPrevented).toBe(true);
    });

    it('is typed after it is released', () => {
      render(<Page />);
      const field = screen.getByRole('textbox');
      press(slash);
      release(slash, field);

      expect(press(slash, field).defaultPrevented).toBe(false);
      expect(press(held, field).defaultPrevented).toBe(false);
    });

    // No keyup comes on a Mac while Command is held.
    it('is typed when it is pressed again without a keyup', () => {
      render(<Page />);
      const field = screen.getByRole('textbox');
      press(slash);

      expect(press(slash, field).defaultPrevented).toBe(false);
      expect(press(held, field).defaultPrevented).toBe(false);
    });

    it('is typed after the user was in another window', () => {
      render(<Page />);
      const field = screen.getByRole('textbox');
      press(slash);
      window.dispatchEvent(new Event('blur'));

      expect(press(held, field).defaultPrevented).toBe(false);
    });

    it('is typed when the shortcut leaves the key to the browser', () => {
      render(<Page preventDefault={false} />);
      const field = screen.getByRole('textbox');

      expect(press(slash).defaultPrevented).toBe(false);
      expect(field).toHaveFocus();
      expect(press(held, field).defaultPrevented).toBe(false);
    });

    it('leaves nothing on the window after it is released', () => {
      const add = vi.spyOn(window, 'addEventListener');
      const remove = vi.spyOn(window, 'removeEventListener');
      onTestFinished(() => {
        add.mockRestore();
        remove.mockRestore();
      });
      const { unmount } = render(<Page />);
      press(slash);
      unmount();
      const added = new Set(add.mock.calls.map(([type]) => type));
      remove.mockClear();

      release(slash);

      expect(added).toContain('keydown');
      expect(remove.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining(['keydown', 'keyup', 'blur']),
      );
      expect(press(held).defaultPrevented).toBe(false);
    });
  });

  it('keeps the browser from acting on a held key that opened a modal', () => {
    function Page() {
      const [open, setOpen] = useState(false);
      useHotkeys('mod+k', () => setOpen(true), { ignoreInputs: false });
      return (
        <Modal isOpen={open} onDismiss={() => setOpen(false)}>
          Commands
        </Modal>
      );
    }
    render(<Page />);
    act(() => {
      press({ key: 'k', code: 'KeyK', ctrlKey: true });
    });

    expect(screen.getByText('Commands')).toBeVisible();
    expect(
      press({ key: 'k', code: 'KeyK', ctrlKey: true, repeat: true })
        .defaultPrevented,
    ).toBe(true);
  });

  it('skips keys typed in fields, unless ignoreInputs is false', async () => {
    const user = userEvent.setup();
    const fields = (
      <>
        <input aria-label="Text" />
        <input aria-label="Search" type="search" />
        <textarea aria-label="Notes" />
        <select aria-label="Size">
          <option>S</option>
        </select>
        <div
          contentEditable
          suppressContentEditableWarning
          aria-label="Editor"
          role="textbox"
        >
          <b>bold</b>
        </div>
        <div
          contentEditable="false"
          suppressContentEditableWarning
          aria-label="Locked"
          role="note"
        >
          text
        </div>
        <input aria-label="Agree" type="checkbox" />
        <button type="button">Save</button>
      </>
    );
    const { callback, rerender } = setup('g', undefined, fields);

    for (const name of ['Text', 'Search', 'Notes']) {
      await user.type(screen.getByLabelText(name), 'g');
    }
    press({ key: 'g' }, screen.getByLabelText('Size'));
    press({ key: 'g' }, screen.getByText('bold'));

    expect(callback).not.toHaveBeenCalled();

    press({ key: 'g' }, screen.getByText('text'));
    press({ key: 'g' }, screen.getByRole('button'));

    expect(callback).toHaveBeenCalledTimes(2);

    rerender(
      <Shortcut keys="g" callback={callback} options={{ ignoreInputs: false }}>
        {fields}
      </Shortcut>,
    );
    await user.type(screen.getByLabelText('Text'), 'g');

    expect(callback).toHaveBeenCalledTimes(3);
  });

  it('leaves Space on a checkbox and arrows in a radio group alone', async () => {
    const user = userEvent.setup();
    const controls = (
      <>
        <input aria-label="Agree" type="checkbox" />
        <input aria-label="Small" type="radio" name="size" defaultChecked />
        <input aria-label="Large" type="radio" name="size" />
      </>
    );
    const { callback, rerender } = setup(
      ['space', 'arrowdown'],
      undefined,
      controls,
    );

    await user.click(screen.getByLabelText('Agree'));
    await user.keyboard(' ');

    expect(screen.getByLabelText('Agree')).not.toBeChecked();

    await user.click(screen.getByLabelText('Small'));
    await user.keyboard('{ArrowDown}');

    expect(screen.getByLabelText('Large')).toBeChecked();
    expect(callback).not.toHaveBeenCalled();

    // An app can still ask for them.
    rerender(
      <Shortcut
        keys={['space', 'arrowdown']}
        callback={callback}
        options={{ ignoreInputs: false }}
      >
        {controls}
      </Shortcut>,
    );
    await user.click(screen.getByLabelText('Agree'));
    await user.keyboard(' ');

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('uses isContentEditable where the browser has it', () => {
    const { callback } = setup('g', undefined, <span>Rich text</span>);
    const span = screen.getByText('Rich text');
    Object.defineProperty(span, 'isContentEditable', { value: true });
    press({ key: 'g' }, span);

    expect(callback).not.toHaveBeenCalled();
  });

  it('sees a field inside a shadow root', () => {
    const { callback } = setup('g', undefined, <div data-testid="host" />);
    const host = screen.getByTestId('host');
    const root = host.attachShadow({ mode: 'open' });
    const input = document.createElement('input');
    root.append(input);
    // The event target outside the shadow root is the host, not the input.
    press({ key: 'g' }, input);

    expect(callback).not.toHaveBeenCalled();

    press({ key: 'g' }, host);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('leaves keys in a shadow root to the web component', () => {
    const { callback, rerender } = setup(
      'space',
      undefined,
      <div data-testid="host" />,
    );
    const root = screen.getByTestId('host').attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    root.append(button);

    expect(press({ key: ' ' }, button).defaultPrevented).toBe(false);
    expect(callback).not.toHaveBeenCalled();

    rerender(
      <Shortcut
        keys="space"
        callback={callback}
        options={{ ignoreInputs: false }}
      >
        <div data-testid="host" />
      </Shortcut>,
    );
    press({ key: ' ' }, button);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('listens only inside the target', () => {
    const callback = vi.fn();
    function Panel() {
      const ref = useRef<HTMLDivElement>(null);
      useHotkeys('delete', callback, { target: ref });
      return (
        <>
          <div ref={ref}>
            <button type="button">Inside</button>
          </div>
          <button type="button">Outside</button>
        </>
      );
    }
    render(<Panel />);
    press({ key: 'Delete' }, screen.getByRole('button', { name: 'Outside' }));

    expect(callback).not.toHaveBeenCalled();

    press({ key: 'Delete' }, screen.getByRole('button', { name: 'Inside' }));

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('runs a scoped hook first, so it wins over a page hook', () => {
    const order: string[] = [];
    function Page() {
      const ref = useRef<HTMLDivElement>(null);
      useHotkeys('escape', () => order.push('page'));
      return (
        <div ref={ref}>
          <Scoped scope={ref} />
          <button type="button">Inside</button>
        </div>
      );
    }

    function Scoped({ scope }: { scope: RefObject<HTMLDivElement | null> }) {
      useHotkeys('escape', () => order.push('panel'), { target: scope });
      return null;
    }
    render(<Page />);
    press({ key: 'Escape' }, screen.getByRole('button'));

    expect(order).toEqual(['panel']);
  });

  it('runs the hook with the deepest target first', () => {
    const order: string[] = [];
    function Page() {
      const outer = useRef<HTMLDivElement>(null);
      const inner = useRef<HTMLDivElement>(null);
      // The outer one starts listening first.
      useHotkeys('escape', () => order.push('outer'), { target: outer });
      return (
        <div ref={outer}>
          <div ref={inner}>
            <Scoped scope={inner} />
            <button type="button">Inside</button>
          </div>
        </div>
      );
    }

    function Scoped({ scope }: { scope: RefObject<HTMLDivElement | null> }) {
      useHotkeys('escape', () => order.push('inner'), { target: scope });
      return null;
    }
    const { rerender } = render(<Page key="first" />);
    rerender(<Page key="second" />);
    press({ key: 'Escape' }, screen.getByRole('button'));

    expect(order).toEqual(['inner']);
  });

  it('lets a Tooltip close on Escape before a target hook', async () => {
    const user = userEvent.setup();
    const panel = vi.fn();
    function Panel() {
      const ref = useRef<HTMLDivElement>(null);
      useHotkeys('escape', panel, { target: ref });
      return (
        <div ref={ref}>
          <Tooltip title="Save the draft">
            <button type="button">Save</button>
          </Tooltip>
        </div>
      );
    }
    render(<Panel />);
    await user.tab();

    expect(await screen.findByRole('tooltip')).toBeVisible();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        screen.queryByRole('tooltip', { hidden: true })?.hidden ?? true,
      ).toBe(true),
    );

    expect(panel).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');

    expect(panel).toHaveBeenCalledTimes(1);
  });

  it('lets a React onKeyDown inside the target go first', () => {
    const page = vi.fn();
    const panel = vi.fn();
    function Panel() {
      const ref = useRef<HTMLDivElement>(null);
      useHotkeys('escape', page);
      useHotkeys('escape', panel, { target: ref });
      return (
        <div ref={ref}>
          <button
            type="button"
            onKeyDown={(event) => {
              // Cancel the edit, not the panel.
              if (event.key === 'Escape') {
                event.preventDefault();
              }
            }}
          >
            Editing
          </button>
          <button type="button">Close</button>
        </div>
      );
    }
    render(<Panel />);
    press({ key: 'Escape' }, screen.getByRole('button', { name: 'Editing' }));

    expect(page).not.toHaveBeenCalled();
    expect(panel).not.toHaveBeenCalled();

    press({ key: 'Escape' }, screen.getByRole('button', { name: 'Close' }));

    expect(panel).toHaveBeenCalledTimes(1);
    expect(page).not.toHaveBeenCalled();
  });

  it('follows a target that is replaced or rendered later', () => {
    const callback = vi.fn();
    function Panel({ section }: { section: string | null }) {
      const ref = useRef<HTMLElement>(null);
      useHotkeys('delete', callback, { target: ref });
      return section ? (
        <section key={section} ref={ref} aria-label={section}>
          <button type="button">{section}</button>
        </section>
      ) : null;
    }
    const { rerender } = render(<Panel section={null} />);
    press({ key: 'Delete' });

    expect(callback).not.toHaveBeenCalled();

    rerender(<Panel section="First" />);
    const first = screen.getByRole('button', { name: 'First' });
    press({ key: 'Delete' }, first);

    expect(callback).toHaveBeenCalledTimes(1);

    rerender(<Panel section="Second" />);
    press({ key: 'Delete' }, screen.getByRole('button', { name: 'Second' }));

    expect(callback).toHaveBeenCalledTimes(2);

    // The old section is out of the page, and out of reach.
    document.body.append(first);
    press({ key: 'Delete' }, first);

    expect(callback).toHaveBeenCalledTimes(2);

    first.remove();
  });

  it('waits in a covered view of a MobileNavigationStack', async () => {
    const user = userEvent.setup();
    const list = vi.fn();
    const details = vi.fn();
    function View({ name, onKey }: { name: string; onKey: () => void }) {
      useHotkeys('delete', onKey);
      return <button type="button">{name}</button>;
    }
    const views = [
      { key: 'list', content: <View name="List" onKey={list} /> },
      { key: 'details', content: <View name="Details" onKey={details} /> },
    ];
    const { rerender } = render(
      <MobileNavigationStack views={views.slice(0, 1)} onBack={() => {}} />,
    );
    await user.keyboard('{Delete}');

    expect(list).toHaveBeenCalledTimes(1);

    rerender(<MobileNavigationStack views={views} onBack={() => {}} />);
    press({ key: 'Delete' }, screen.getByRole('button', { name: 'Details' }));

    expect(details).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(1);

    // Back: the list acts again.
    rerender(
      <MobileNavigationStack views={views.slice(0, 1)} onBack={() => {}} />,
    );
    await user.keyboard('{Delete}');

    expect(list).toHaveBeenCalledTimes(2);
    expect(details).toHaveBeenCalledTimes(1);
  });

  it('stops listening when disabled and on unmount', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { callback, rerender, unmount } = setup('j');
    rerender(
      <Shortcut keys="j" callback={callback} options={{ enabled: false }} />,
    );
    press({ key: 'j' });

    expect(callback).not.toHaveBeenCalled();

    rerender(<Shortcut keys="j" callback={callback} />);
    press({ key: 'j' });

    expect(callback).toHaveBeenCalledTimes(1);

    unmount();
    press({ key: 'j' });

    expect(callback).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
  });

  it('does not run a hook that an earlier callback stopped', () => {
    const second = vi.fn();
    function Page() {
      const [shown, setShown] = useState(true);
      // Siblings start listening in order, so the first one runs first.
      return (
        <>
          <Shortcut
            keys="j"
            callback={() => flushSync(() => setShown(false))}
            options={{ preventDefault: false }}
          />
          {shown && <Shortcut keys="j" callback={second} />}
        </>
      );
    }
    render(<Page />);
    press({ key: 'j' });

    expect(second).not.toHaveBeenCalled();
  });

  it('calls the latest callback without a new listener', () => {
    const add = vi.spyOn(window, 'addEventListener');
    function Counter() {
      const [count, setCount] = useState(0);
      useHotkeys(['j'], () => setCount(count + 1));
      return <output>{count}</output>;
    }
    render(<Counter />);
    const listeners = add.mock.calls.filter(([type]) => type === 'keydown');
    press({ key: 'j' });
    press({ key: 'j' });

    expect(screen.getByRole('status')).toHaveTextContent('2');
    expect(add.mock.calls.filter(([type]) => type === 'keydown')).toEqual(
      listeners,
    );
  });

  it('warns about a hotkey it can not read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { callback } = setup(['ctrl+', 'a+b', '', 'shift', 'x']);

    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"a+b"'));

    press({ key: 'x' });
    press({ key: 'Shift', shiftKey: true });

    expect(callback.mock.calls.map((call) => call[1])).toEqual(['x']);
  });

  it('skips a keydown without a key, like Chrome sends for autofill', () => {
    const { callback } = setup('a');
    const event = new KeyboardEvent('keydown', { bubbles: true });
    Object.defineProperty(event, 'key', { value: undefined });
    act(() => {
      document.body.dispatchEvent(event);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it('skips the plain Event Chrome sends as keydown for autofill', () => {
    const { callback } = setup(['a', 'mod+k']);
    // It would throw in a listener, which jsdom reports here.
    const errors = vi.fn();
    window.addEventListener('error', errors);
    try {
      act(() => {
        document.body.dispatchEvent(new Event('keydown', { bubbles: true }));
      });

      expect(errors).not.toHaveBeenCalled();
      expect(callback).not.toHaveBeenCalled();

      press({ key: 'a' });

      expect(callback).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('error', errors);
    }
  });

  it('runs for a key sent to the window itself', () => {
    const { callback } = setup('a');
    press({ key: 'a' }, window);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('does not warn in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      function Panel() {
        const ref = useRef<HTMLDivElement>(null);
        useHotkeys('ctrl+', () => {}, { target: ref });
        return null;
      }
      render(<Panel />);

      expect(warn).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe('modals', () => {
    it('does not run while a Modal is open', async () => {
      const user = userEvent.setup();
      const page = vi.fn();
      const inModal = vi.fn();
      function App() {
        const [open, setOpen] = useState(false);
        useHotkeys('n', page);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            <Modal isOpen={open} onDismiss={() => setOpen(false)} title="Edit">
              <ModalForm onKey={inModal} />
            </Modal>
          </>
        );
      }

      function ModalForm({ onKey }: { onKey: () => void }) {
        const ref = useRef<HTMLFormElement>(null);
        useHotkeys('n', onKey, { target: ref });
        return (
          <form ref={ref}>
            <button type="button">Save</button>
          </form>
        );
      }
      render(<App />);
      await user.keyboard('n');

      expect(page).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'Open' }));
      await screen.findByRole('dialog');
      press({ key: 'n' }, screen.getByRole('button', { name: 'Save' }));
      press({ key: 'n' });

      expect(page).toHaveBeenCalledTimes(1);
      expect(inModal).toHaveBeenCalledTimes(1);

      await user.keyboard('{Escape}');
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      press({ key: 'n' });

      expect(page).toHaveBeenCalledTimes(2);
    });

    it('does not run a target around a modal dialog, only one inside it', () => {
      const panel = vi.fn();
      const inDialog = vi.fn();
      function Panel() {
        const panelRef = useRef<HTMLDivElement>(null);
        const formRef = useRef<HTMLFormElement>(null);
        useHotkeys('delete', panel, { target: panelRef });
        useHotkeys('enter', inDialog, { target: formRef });
        return (
          <div ref={panelRef}>
            <dialog open aria-label="Confirm">
              <form ref={formRef}>
                <button type="button">Delete</button>
              </form>
            </dialog>
          </div>
        );
      }
      render(<Panel />);
      // jsdom has no showModal(), so say this one is modal.
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        return selector === 'dialog:modal'
          ? this.tagName === 'DIALOG'
          : matches.call(this, selector);
      });
      const button = screen.getByRole('button');
      press({ key: 'Delete' }, button);
      press({ key: 'Enter' }, button);

      expect(panel).not.toHaveBeenCalled();
      expect(inDialog).toHaveBeenCalledTimes(1);
    });

    it('does not run a target while a modal outside it is open', () => {
      const callback = vi.fn();
      function Section({ sheet }: { sheet: boolean }) {
        const ref = useRef<HTMLElement>(null);
        useHotkeys('delete', callback, { target: ref });
        return (
          <>
            <section ref={ref}>
              <button type="button">Field</button>
            </section>
            {/* Like a Picker sheet: open, while focus stays on the field. */}
            {sheet && <div data-dmk-modal="" data-open="true" role="dialog" />}
          </>
        );
      }
      const { rerender } = render(<Section sheet />);
      const field = screen.getByRole('button', { name: 'Field' });
      press({ key: 'Delete' }, field);

      expect(callback).not.toHaveBeenCalled();

      rerender(<Section sheet={false} />);
      press({ key: 'Delete' }, field);

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('runs a target in the top modal when the one below is covered', () => {
      const callback = vi.fn();
      function Stack() {
        const ref = useRef<HTMLFormElement>(null);
        useHotkeys('enter', callback, { target: ref });
        return (
          <>
            {/* A Modal makes everything outside it inert, also a Modal
                below it. */}
            <div data-dmk-modal="" data-open="true" role="dialog" inert />
            <div data-dmk-modal="" data-open="true" role="dialog">
              <form ref={ref}>
                <button type="button">Save</button>
              </form>
            </div>
          </>
        );
      }
      render(<Stack />);
      press({ key: 'Enter' }, screen.getByRole('button', { hidden: true }));

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('runs while a Popover is open, as it is not modal', async () => {
      const user = userEvent.setup();
      const { callback } = setup(
        'mod+k',
        { ignoreInputs: false },
        <Popover content="Filters">
          <button type="button">Filter</button>
        </Popover>,
      );
      await user.click(screen.getByRole('button', { name: 'Filter' }));

      expect(await screen.findByRole('dialog')).toHaveAttribute('data-open');

      setPlatform('Win32');
      press({ key: 'k', ctrlKey: true }, screen.getByRole('dialog'));

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('runs inside a modal that displays the target through a slot', async () => {
      const user = userEvent.setup();
      const scoped = vi.fn();
      const page = vi.fn();

      function Page() {
        const ref = useRef<HTMLButtonElement>(null);
        useHotkeys('n', scoped, { target: ref, preventDefault: false });
        useHotkeys('n', page);

        return (
          <div data-testid="host">
            <button type="button" ref={ref}>
              Next
            </button>
          </div>
        );
      }

      render(<Page />);
      const root = screen.getByTestId('host').attachShadow({ mode: 'open' });
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.append(document.createElement('slot'));
      root.append(dialog);

      await user.click(screen.getByText('Next'));
      await user.keyboard('n');

      expect(scoped).toHaveBeenCalledOnce();
      expect(page).not.toHaveBeenCalled();
    });

    it('does not run for a key in a modal in a shadow root', () => {
      // ignoreInputs would skip a key in a shadow root anyway.
      const { callback } = setup(
        'n',
        { ignoreInputs: false },
        <div data-testid="host" />,
      );
      const root = screen.getByTestId('host').attachShadow({ mode: 'open' });
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      const button = document.createElement('button');
      dialog.append(button);
      root.append(dialog);
      press({ key: 'n' }, button);

      expect(callback).not.toHaveBeenCalled();
    });

    it('is not stopped by inert content or a modal with display: none', () => {
      const aside = document.createElement('aside');
      aside.inert = true;
      aside.setAttribute('inert', '');
      document.body.append(aside);
      const { callback } = setup(
        'n',
        undefined,
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          data-testid="menu"
        />,
      );
      const menu = screen.getByTestId('menu');
      // jsdom has no layout. In a browser, display: none makes this false.
      Object.defineProperty(menu, 'checkVisibility', { value: () => false });
      try {
        press({ key: 'n' });

        expect(callback).toHaveBeenCalledTimes(1);
      } finally {
        aside.remove();
      }
    });

    it('does not look at the page for a key that matches nothing', () => {
      setup(['mod+k', 'mod+s'], { ignoreInputs: false });
      const query = vi.spyOn(document, 'querySelectorAll');
      press({ key: 'a' });
      press({ key: 'b' });

      expect(query).not.toHaveBeenCalled();
    });

    it('does not run while an aria-modal element shows', () => {
      const { callback, rerender } = setup(
        'n',
        undefined,
        <div role="dialog" aria-modal="true" aria-label="Menu" />,
      );
      press({ key: 'n' });

      expect(callback).not.toHaveBeenCalled();

      // A closed one that stays in the page does not count.
      rerender(
        <Shortcut keys="n" callback={callback}>
          <div hidden>
            <div role="dialog" aria-modal="true" aria-label="Menu" />
          </div>
        </Shortcut>,
      );
      press({ key: 'n' });

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('does not run while a native modal dialog is open', () => {
      const { callback } = setup(
        'n',
        undefined,
        <>
          <dialog open data-testid="modal" />
          <dialog open data-testid="plain" />
        </>,
      );
      const modal = screen.getByTestId('modal');
      const plain = screen.getByTestId('plain');
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        if (selector === 'dialog:modal') {
          return this === modal;
        }
        return matches.call(this, selector);
      });
      press({ key: 'n' });

      expect(callback).not.toHaveBeenCalled();

      modal.removeAttribute('open');
      press({ key: 'n' });

      expect(callback).toHaveBeenCalledTimes(1);
      expect(plain).toBeInTheDocument();
    });

    it('ignores :modal in a browser that does not know it', () => {
      const { callback } = setup('n', undefined, <dialog open />);
      const matches = Element.prototype.matches;
      vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        if (selector === 'dialog:modal') {
          throw new SyntaxError('unknown pseudo-class');
        }
        return matches.call(this, selector);
      });
      press({ key: 'n' });

      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  it('works when rendered on the server', async () => {
    const { renderToString } = await import('react-dom/server');
    const html = renderToString(
      <Shortcut keys="mod+k" callback={() => {}}>
        <p>Page</p>
      </Shortcut>,
    );

    expect(html).toBe('<p>Page</p>');
  });

  it('does not let plain non-letter hotkeys match Alt+<key> on Windows or Linux', () => {
    setPlatform('Win32');
    const { callback } = setup(['1', 'alt+1']);
    const event = press({ key: '1', altKey: true });

    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback.mock.calls[0][1]).toBe('alt+1');
    expect(event.defaultPrevented).toBe(true);
  });

  it('does not treat Object.prototype property names as modifiers or aliases', () => {
    const { callback } = setup('constructor');
    press({ key: 'constructor' });

    expect(callback).toHaveBeenCalledTimes(1);
  });
});

it('does not warn or listen with an empty list of hotkeys', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const add = vi.spyOn(window, 'addEventListener');
  const { rerender, callback } = setup([]);

  expect(warn).not.toHaveBeenCalled();
  expect(add.mock.calls.some(([type]) => type === 'keydown')).toBe(false);

  rerender(<Shortcut keys={['']} callback={callback} />);

  expect(warn).toHaveBeenCalledTimes(1);
});
