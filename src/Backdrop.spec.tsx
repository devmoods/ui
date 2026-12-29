import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, onTestFinished, test } from 'vitest';

import { Modal } from './Modal';
import { Picker } from './Picker';

afterEach(() => {
  document.head.querySelector('[data-late]')?.remove();
});

// A stylesheet that loads after the first render, like on a slow network. jsdom
// fires its load event.
function loadStyles(css: string) {
  const style = document.createElement('style');
  style.setAttribute('data-late', '');
  style.textContent = css;
  document.head.append(style);
}

function addLink() {
  const link = document.createElement('link');
  document.head.append(link);
  onTestFinished(() => link.remove());
  return link;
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

// Ariakit renders again after a popup opens, and then the backdrop looks too.
// After this, only a stylesheet makes it look.
async function settle() {
  await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus());
  await nextFrame();
  await nextFrame();
}

const getZIndex = () => getComputedStyle(getBackdrop()).zIndex;

test('the backdrop gets the z-index of a popup whose styles load after it mounts', async () => {
  const { rerender } = render(
    <Modal title="Shop" className="late" isOpen={false} />,
  );
  loadStyles('.late { z-index: 850 }');

  rerender(<Modal title="Shop" className="late" isOpen />);
  await settle();

  expect(getZIndex()).toBe('850');
});

test('an open popup and its backdrop stay on the same layer when the styles load', async () => {
  render(<Modal title="Shop" className="late" isOpen />);
  await settle();

  expect(getZIndex()).toBe('auto');

  loadStyles('.late { z-index: 750 } [data-backdrop] { z-index: 800 }');
  await nextFrame();

  expect(getZIndex()).toBe('750');
});

test('a stylesheet that fails can be the last one the browser waits for', async () => {
  render(<Modal title="Shop" isOpen />);
  const link = addLink();
  await settle();

  screen.getByRole('dialog').style.zIndex = '750';
  await nextFrame();

  expect(getZIndex()).toBe('auto');

  fireEvent.error(link);
  await nextFrame();

  expect(getZIndex()).toBe('750');
});

test('an image that loads does not make an open backdrop look again', async () => {
  render(
    <Modal title="Shop" isOpen>
      <img src="/shoe.png" alt="Shoe" />
    </Modal>,
  );
  await settle();

  screen.getByRole('dialog').style.zIndex = '750';
  fireEvent.load(screen.getByRole('img'));
  await nextFrame();

  expect(getZIndex()).toBe('auto');
});

test('the backdrop does not look again after the popup closes', async () => {
  const { rerender } = render(<Modal title="Shop" isOpen />);
  const link = addLink();
  await settle();

  screen.getByRole('dialog').style.zIndex = '750';
  // Closes before the frame after the load.
  fireEvent.load(link);
  rerender(<Modal title="Shop" isOpen={false} />);
  fireEvent.load(link);
  await nextFrame();

  expect(getZIndex()).toBe('auto');
});

test('the element around the sheet of a Picker is on the layer of the sheet', async () => {
  const user = userEvent.setup();
  render(
    <Picker
      label="City"
      sheet
      options={[{ label: 'Oslo', value: 'oslo' }]}
      value={null}
      onChange={() => {}}
    />,
  );
  await user.click(screen.getByRole('combobox'));
  const wrapper = screen.getByRole('dialog').parentElement!;
  // Ariakit copies the z-index to it for the last time two frames after it
  // opens.
  await nextFrame();
  await nextFrame();
  await nextFrame();

  expect(wrapper.style.zIndex).toBe('auto');

  loadStyles('body [role="dialog"] { z-index: 1200 }');
  await nextFrame();

  expect(getZIndex()).toBe('1200');
  expect(wrapper.style.zIndex).toBe('1200');
});

test('the backdrop keeps an `auto` that the app gives the popup', async () => {
  loadStyles('[data-backdrop] { z-index: 800 }');

  render(<Modal title="Shop" style={{ zIndex: 'auto' }} isOpen />);
  await settle();

  expect(getZIndex()).toBe('auto');
});

test('the backdrop follows a z-index in the style of the popup', async () => {
  render(<Modal title="Shop" style={{ zIndex: 2000 }} isOpen />);
  await settle();

  expect(getZIndex()).toBe('2000');
});
