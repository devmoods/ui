import { render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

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

const getZIndex = () => getComputedStyle(getBackdrop()).zIndex;

test('the backdrop gets the z-index of a popup whose styles load after it mounts', () => {
  const { rerender } = render(
    <Modal title="Shop" className="late" isOpen={false} />,
  );
  loadStyles('.late { z-index: 850 }');

  rerender(<Modal title="Shop" className="late" isOpen />);

  expect(getZIndex()).toBe('850');
});

test('the class of the backdrop sets the z-index when the popup is open before its styles load', () => {
  render(<Modal title="Shop" isOpen />);

  loadStyles('[data-backdrop] { z-index: 800 }');

  expect(getZIndex()).toBe('800');
});

test('the backdrop follows a z-index in the style of the popup', () => {
  render(<Modal title="Shop" style={{ zIndex: 2000 }} isOpen />);

  expect(getZIndex()).toBe('2000');
});
