import { fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { expect, test } from 'vitest';

import { ThemeProvider } from './theme';
import { DRAGGED } from './touchDrag';

const finger = { pointerId: 1, isPrimary: true, pointerType: 'touch' };

const saveButton = (
  <button
    type="button"
    onPointerDown={(e) => e.stopPropagation()}
    onPointerMove={(e) => e.stopPropagation()}
  >
    Save
  </button>
);

function renderButton() {
  const { unmount } = render(<ThemeProvider>{saveButton}</ThemeProvider>);

  return { button: screen.getByRole('button', { name: 'Save' }), unmount };
}

function scrollFrom(element: Element) {
  fireEvent.pointerDown(element, finger);
  fireEvent.pointerCancel(element, finger);
}

const getMarked = () => [...document.querySelectorAll(`[${DRAGGED}]`)];

// Browser tests in e2e/storybook/tests/touch.spec.ts check how it looks.
test('a button is marked from when the browser scrolls to the next touch', () => {
  const { button } = renderButton();

  fireEvent.pointerDown(button, finger);

  expect(getMarked()).toEqual([]);

  fireEvent.pointerCancel(button, finger);

  expect(getMarked()).toEqual([button]);

  // A second finger does not end the scroll of the first.
  fireEvent.pointerDown(button, { ...finger, pointerId: 2, isPrimary: false });

  expect(getMarked()).toEqual([button]);

  fireEvent.pointerDown(button, { ...finger, pointerId: 3 });

  expect(getMarked()).toEqual([]);
});

test.each([
  ['to the side', { clientX: 90, clientY: 100 }],
  ['down', { clientX: 100, clientY: 110 }],
])('a finger that moves 10px %s marks the button', (_, to) => {
  const { button } = renderButton();

  fireEvent.pointerDown(button, { ...finger, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(button, { ...finger, clientX: 109, clientY: 91 });

  expect(getMarked()).toEqual([]);

  // Another finger that moves is not the drag.
  fireEvent.pointerMove(button, { ...finger, ...to, pointerId: 2 });

  expect(getMarked()).toEqual([]);

  // A swipe captures the pointer, so the event can come from a parent.
  fireEvent.pointerMove(document.body, { ...finger, ...to });

  expect(getMarked()).toEqual([button]);
});

test('a key press ends the mark, so Space shows as pressed', () => {
  const { button } = renderButton();

  scrollFrom(button);
  fireEvent.keyDown(button, { key: ' ' });

  expect(getMarked()).toEqual([]);
});

test('a mouse that moves while it presses marks nothing', () => {
  const { button } = renderButton();
  const mouse = { ...finger, pointerType: 'mouse' };

  fireEvent.pointerDown(button, { ...mouse, clientX: 100 });
  fireEvent.pointerMove(button, { ...mouse, clientX: 150 });
  fireEvent.pointerCancel(button, mouse);

  expect(getMarked()).toEqual([]);
});

// A browser presses all of these at once.
test('a label is marked with its field, and a link with the label it is in', () => {
  render(
    <ThemeProvider>
      <label htmlFor="size">Size</label>
      <select id="size" />
      <label>
        <input type="checkbox" /> I accept the <a href="/terms">terms</a>
      </label>
    </ThemeProvider>,
  );
  const size = screen.getByText('Size');

  scrollFrom(size);

  expect(getMarked()).toEqual([size, screen.getByRole('combobox')]);

  const link = screen.getByRole('link', { name: 'terms' });
  scrollFrom(link);

  expect(getMarked()).toEqual([
    link.closest('label'),
    screen.getByRole('checkbox'),
    link,
  ]);
});

function InShadowRoot({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const root = host && (host.shadowRoot ?? host.attachShadow({ mode: 'open' }));

  return (
    <div ref={setHost} data-testid="host">
      {root && createPortal(children, root)}
    </div>
  );
}

test('a button in a shadow root is marked', () => {
  render(
    <ThemeProvider>
      <InShadowRoot>{saveButton}</InShadowRoot>
    </ThemeProvider>,
  );
  const button = screen
    .getByTestId('host')
    .shadowRoot!.querySelector('button')!;

  fireEvent.pointerDown(button, { ...finger, composed: true });
  fireEvent.pointerCancel(button, { ...finger, composed: true });

  expect(button).toHaveAttribute(DRAGGED);
});

test('nothing is marked after the provider unmounts during a scroll', () => {
  const { button, unmount } = renderButton();
  const outside = document.body.appendChild(document.createElement('button'));

  scrollFrom(button);
  unmount();

  expect(button).not.toHaveAttribute(DRAGGED);

  scrollFrom(outside);

  expect(getMarked()).toEqual([]);

  outside.remove();
});

test('a provider that unmounts during a scroll leaves the mark to the others', () => {
  const { button } = renderButton();
  const other = render(<ThemeProvider>Preview</ThemeProvider>);

  scrollFrom(button);
  other.unmount();

  expect(getMarked()).toEqual([button]);

  fireEvent.pointerDown(button, finger);

  expect(getMarked()).toEqual([]);
});
