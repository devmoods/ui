import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, onTestFinished, test } from 'vitest';

import { Modal } from './Modal';

afterEach(() => {
  document.head.querySelector('[data-late]')?.remove();
});

// A stylesheet that loads after the first render, like on a slow network.
function loadStyles(css: string) {
  const style = document.createElement('style');
  style.setAttribute('data-late', '');
  style.textContent = css;
  document.head.append(style);
}

const getBackdrop = () =>
  document.querySelector<HTMLElement>(
    `[data-backdrop="${screen.getByRole('dialog', { hidden: true }).id}"]`,
  )!;

const nextFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      }),
  );

const getZIndex = () => getComputedStyle(getBackdrop()).zIndex;

test('the backdrop gets the z-index of a popup whose styles load after it mounts', () => {
  const { rerender } = render(
    <Modal title="Shop" className="late" isOpen={false} />,
  );
  loadStyles('.late { z-index: 850 }');

  rerender(<Modal title="Shop" className="late" isOpen />);

  expect(getZIndex()).toBe('850');
});

test('an open popup and its backdrop stay on the same layer when the styles load', async () => {
  render(<Modal title="Shop" className="late" isOpen />);
  expect(getZIndex()).toBe('auto');

  loadStyles('.late { z-index: 750 } [data-backdrop] { z-index: 800 }');

  await waitFor(() => expect(getZIndex()).toBe('750'));
});

test('a stylesheet that fails can be the last one the browser waits for', async () => {
  render(<Modal title="Shop" className="late" isOpen />);
  const link = document.createElement('link');
  document.head.append(link);
  onTestFinished(() => link.remove());

  screen.getByRole('dialog').style.zIndex = '750';
  fireEvent.error(link);

  await waitFor(() => expect(getZIndex()).toBe('750'));
});

test('only stylesheets make an open backdrop look again, and not after it closes', async () => {
  const { rerender } = render(
    <Modal title="Shop" isOpen>
      <img src="/shoe.png" alt="Shoe" />
    </Modal>,
  );
  const dialog = screen.getByRole('dialog');
  const link = document.createElement('link');
  document.head.append(link);
  onTestFinished(() => link.remove());

  // Ariakit renders again after it opens, and then the backdrop looks too.
  await waitFor(() => expect(dialog).toHaveFocus());
  await nextFrame();
  await nextFrame();

  dialog.style.zIndex = '750';
  fireEvent.load(screen.getByRole('img'));
  await nextFrame();
  expect(getZIndex()).toBe('auto');

  // Closes before the frame after the load.
  fireEvent.load(link);
  rerender(<Modal title="Shop" isOpen={false} />);
  fireEvent.load(link);
  await nextFrame();
  expect(getZIndex()).toBe('auto');
});

test('the backdrop keeps an `auto` that the app gives the popup', () => {
  loadStyles('[data-backdrop] { z-index: 800 }');

  render(<Modal title="Shop" style={{ zIndex: 'auto' }} isOpen />);

  expect(getZIndex()).toBe('auto');
});

test('the backdrop follows a z-index in the style of the popup', () => {
  render(<Modal title="Shop" style={{ zIndex: 2000 }} isOpen />);

  expect(getZIndex()).toBe('2000');
});
