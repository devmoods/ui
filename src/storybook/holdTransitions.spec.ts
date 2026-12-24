import { onTestFinished } from 'vitest';

import { holdTransitions } from './holdTransitions';

// jsdom does not load stylesheets, so a link has no `sheet` until it is set.
function addStylesheet({ loaded = false } = {}) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  if (loaded) {
    Object.defineProperty(link, 'sheet', { value: {} });
  }
  document.head.append(link);
  onTestFinished(() => link.remove());

  return link;
}

function mockReadyState(state: DocumentReadyState) {
  const spy = vi.spyOn(document, 'readyState', 'get').mockReturnValue(state);
  onTestFinished(() => spy.mockRestore());
}

// Whether transitions are off, after everything that is ready has run.
async function isHeld() {
  await new Promise((resolve) => setTimeout(resolve));

  const element = document.createElement('div');
  element.style.transition = 'opacity 1s';
  document.body.append(element);
  const { transition } = getComputedStyle(element);
  element.remove();

  return transition === 'none';
}

beforeEach(() => mockReadyState('interactive'));

test('holdTransitions() turns transitions off until every stylesheet has loaded', async () => {
  addStylesheet({ loaded: true });
  const first = addStylesheet();
  const second = addStylesheet();
  holdTransitions();

  expect(await isHeld()).toBe(true);

  first.dispatchEvent(new Event('load'));

  expect(await isHeld()).toBe(true);

  second.dispatchEvent(new Event('load'));

  expect(await isHeld()).toBe(false);
});

test('holdTransitions() does not wait for a stylesheet that fails', async () => {
  const link = addStylesheet();
  holdTransitions();

  expect(await isHeld()).toBe(true);

  link.dispatchEvent(new Event('error'));

  expect(await isHeld()).toBe(false);
});

test('holdTransitions() ends with the page load when a stylesheet had failed before', async () => {
  addStylesheet();
  holdTransitions();

  expect(await isHeld()).toBe(true);

  window.dispatchEvent(new Event('load'));

  expect(await isHeld()).toBe(false);
});

test('holdTransitions() does nothing when the page has loaded', async () => {
  mockReadyState('complete');
  addStylesheet();
  holdTransitions();

  expect(await isHeld()).toBe(false);
});

test('holdTransitions() does nothing without stylesheets, or when all have loaded', async () => {
  holdTransitions();

  expect(await isHeld()).toBe(false);

  addStylesheet({ loaded: true });
  holdTransitions();

  expect(await isHeld()).toBe(false);
});
