import { onTestFinished } from 'vitest';

import { revealFocusInPopup } from './revealInPopup';

// jsdom has no layout, so the boxes are set by hand.
function setTop(element: Element, top: number, height: number) {
  element.getBoundingClientRect = () =>
    ({ top, bottom: top + height, height }) as DOMRect;
}

function renderPopup() {
  const popup = document.createElement('div');
  const day = document.createElement('button');
  popup.append(day);
  document.body.append(popup);
  onTestFinished(() => popup.remove());
  // The popup shows 100 to 300 on the screen.
  setTop(popup, 100, 200);
  popup.scrollTop = 50;
  day.focus();
  return { popup, day };
}

test('scrolls down to a day below the popup', () => {
  const { popup, day } = renderPopup();
  setTop(day, 320, 40);
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(110);
});

test('scrolls up to a day above the popup', () => {
  const { popup, day } = renderPopup();
  setTop(day, 80, 40);
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(30);
});

test('shows the top of an element higher than the popup', () => {
  const { popup, day } = renderPopup();
  setTop(day, 150, 400);
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(100);
});

test('keeps the padding of the popup around the day, in whole pixels', () => {
  const { popup, day } = renderPopup();
  popup.style.padding = '8px';
  setTop(day, 280.5, 40);
  revealFocusInPopup(popup);

  // 320.5 - (300 - 8) = 28.5, rounded up.
  expect(popup.scrollTop).toBe(79);

  setTop(day, 100.5, 40);
  revealFocusInPopup(popup);

  // (100 + 8) - 100.5 = 7.5, rounded up.
  expect(popup.scrollTop).toBe(71);
});

test('leaves a visible day alone', () => {
  const { popup, day } = renderPopup();
  setTop(day, 150, 40);
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(50);
});

test('does nothing when focus is outside the popup, or on it', () => {
  const { popup, day } = renderPopup();
  setTop(day, 320, 40);
  const outside = document.createElement('button');
  document.body.append(outside);
  onTestFinished(() => outside.remove());
  outside.focus();
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(50);

  popup.tabIndex = -1;
  popup.focus();
  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(50);

  revealFocusInPopup(null);
});

test('scrolls a popup inside a shadow root', () => {
  const host = document.createElement('div');
  document.body.append(host);
  onTestFinished(() => host.remove());
  const shadow = host.attachShadow({ mode: 'open' });
  const popup = document.createElement('div');
  const day = document.createElement('button');
  popup.append(day);
  shadow.append(popup);
  setTop(popup, 100, 200);
  setTop(day, 320, 40);
  day.focus();

  // The document only knows the host.
  expect(document.activeElement).toBe(host);

  revealFocusInPopup(popup);

  expect(popup.scrollTop).toBe(60);
});
