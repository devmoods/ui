import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { Modal } from './Modal';
import { dimSafariBars, toSafariColor } from './safariBars';

// jsdom has no layout. The hit test finds what a test puts here, by edge.
let hits: { top: Element[]; bottom: Element[] };
let running: boolean;
let closers: ((() => void) | undefined)[] = [];

type Style = Record<string, string>;

const NAVY = 'rgb(0, 0, 128)';
const GREEN = 'rgb(0, 128, 0)';
const DIM = 'rgba(0, 0, 0, 0.4)';
const PAGE = 'rgb(250, 250, 250)';
const over = (color: string, percent: number, under: string) =>
  `color-mix(in srgb, ${color} ${percent}%, ${under})`;

beforeEach(() => {
  hits = { top: [], bottom: [] };
  running = false;
  document.documentElement.style.backgroundColor = PAGE;
  document.elementsFromPoint = (_, y) => (y === 4 ? hits.top : hits.bottom);
  Element.prototype.getAnimations = () =>
    running ? [{ playState: 'running' } as Animation] : [];
});

afterEach(async () => {
  closers.forEach((close) => close?.());
  closers = [];
  document.body.replaceChildren();

  // The bars go when the backdrop is gone.
  await waitFor(() => expect(getBars()).toHaveLength(0));
  await frames(2);

  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
  Reflect.deleteProperty(document, 'elementsFromPoint');
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  vi.restoreAllMocks();
});

async function frames(count: number) {
  for (let i = 0; i < count; i++) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
  }
}

function add(style: Style, parent: Element = document.body) {
  const element = document.createElement('div');
  Object.assign(element.style, style);
  parent.append(element);
  return element;
}

function setSize(
  element: HTMLElement,
  size: Partial<
    Record<
      'offsetTop' | 'offsetWidth' | 'offsetHeight' | 'offsetParent',
      unknown
    >
  >,
) {
  for (const [key, value] of Object.entries(size)) {
    Object.defineProperty(element, key, { value, configurable: true });
  }
}

function addHeader(style: Style = {}, width = 1024, height = 60) {
  const header = add({ position: 'fixed', backgroundColor: NAVY, ...style });
  header.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  hits.top = [header];
  return header;
}

function addBackdrop(style: Style = {}) {
  const portal = add({});
  return add({ position: 'fixed', backgroundColor: DIM, ...style }, portal);
}

// Opens a popup. Gives what closes it, also after the test.
function open(backdrop: HTMLElement) {
  const close = dimSafariBars(backdrop);
  closers.push(close);
  return close;
}

const getBars = () => [
  ...document.querySelectorAll<HTMLElement>('[data-safari-dim]'),
];

const getEdges = () => getBars().map((bar) => bar.dataset.safariDim);

const getColors = () => getBars().map((bar) => bar.style.backgroundColor);

// jsdom writes a color in its own way when it is set.
function normalize(color: string) {
  const { style } = document.createElement('div');
  style.backgroundColor = color;
  return style.backgroundColor;
}

const expectColors = (top: string, bottom: string) =>
  waitFor(() =>
    expect(getColors()).toEqual([normalize(top), normalize(bottom)]),
  );

test.each([
  ['a solid color', NAVY, NAVY],
  ['a mostly opaque color, made solid', 'rgba(0, 0, 128, 0.8)', NAVY],
  [
    'a see-through color, blended with the page',
    'rgba(0, 0, 128, 0.5)',
    over(NAVY, 50, 'white'),
  ],
  [
    'an alpha in percent after a slash',
    'oklch(0.5 0.1 200 / 25%)',
    over('oklch(0.5 0.1 200)', 25, 'white'),
  ],
  [
    'an alpha after a slash, made solid',
    'color(srgb 0 0 0.5 / 0.9)',
    'color(srgb 0 0 0.5)',
  ],
  [
    'an alpha in percent after a comma',
    'hsla(200, 50%, 50%, 30%)',
    over('hsl(200, 50%, 50%)', 30, 'white'),
  ],
  ['no alpha', 'rgba(0, 0, 0, 0)', 'white'],
  ['the transparent keyword', 'transparent', 'white'],
  ['no color', '', 'white'],
])(
  'toSafariColor gives the color Safari shows for %s',
  (_, color, expected) => {
    expect(toSafariColor(color, 'white')).toBe(expected);
  },
);

test('the bars dim the header and the page, until the backdrop is hidden', async () => {
  addHeader();
  const backdrop = addBackdrop();

  const close = open(backdrop)!;

  await expectColors(
    over('rgb(0, 0, 0)', 40, NAVY),
    over('rgb(0, 0, 0)', 40, PAGE),
  );
  // Next to the popup, and not something to read or tap.
  for (const bar of getBars()) {
    expect(bar.parentElement).toBe(backdrop.parentElement);
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar.style.pointerEvents).toBe('none');
  }

  // Closed, and fading out.
  close();
  backdrop.style.opacity = '0.5';

  await expectColors(
    over('rgb(0, 0, 0)', 20, NAVY),
    over('rgb(0, 0, 0)', 20, PAGE),
  );

  // Faded out, but it still covers the header where Safari looks.
  backdrop.style.opacity = '0';

  await expectColors(
    over('rgb(0, 0, 0)', 0, NAVY),
    over('rgb(0, 0, 0)', 0, PAGE),
  );

  backdrop.style.display = 'none';

  await waitFor(() => expect(getBars()).toHaveLength(0));
});

test('the bars wait for a backdrop that is hidden when the popup opens', async () => {
  addHeader();
  const backdrop = addBackdrop({ display: 'none' });

  open(backdrop);
  await frames(15);

  expect(getBars()).toHaveLength(0);

  backdrop.style.display = 'block';

  await waitFor(() => expect(getBars()).toHaveLength(2));
});

test('the bars are put back for each new color, and only then', async () => {
  addHeader();
  const backdrop = addBackdrop();

  open(backdrop);
  await waitFor(() => expect(getBars()).toHaveLength(2));

  // Safari looks again only when a fixed element is added or removed.
  let added = 0;
  const observer = new MutationObserver((records) => {
    added += records.reduce(
      (sum, { addedNodes }) => sum + addedNodes.length,
      0,
    );
  });
  observer.observe(backdrop.parentElement!, { childList: true });

  await frames(5);

  expect(added).toBe(0);

  backdrop.style.opacity = '0.5';

  await waitFor(() => expect(added).toBe(2));

  observer.disconnect();
});

test('the bars stop looking when nothing changes, and go on while the backdrop fades', async () => {
  addHeader();
  const backdrop = addBackdrop();
  running = true;

  open(backdrop);
  await frames(30);

  const getStyle = vi.spyOn(window, 'getComputedStyle');
  await frames(5);

  expect(getStyle).toHaveBeenCalled();

  // The fade is done.
  running = false;
  await frames(15);

  getStyle.mockClear();
  await frames(5);

  expect(getStyle).not.toHaveBeenCalled();
});

test('the header is found past the popup, from the element that was hit', async () => {
  const header = addHeader();
  const backdrop = addBackdrop();
  // A popup that mounts open is on the page already. The link in the header
  // has no color.
  hits.top = [backdrop, add({}, header), header];

  open(backdrop);

  await expectColors(
    over('rgb(0, 0, 0)', 40, NAVY),
    over('rgb(0, 0, 0)', 40, PAGE),
  );
});

test.each([
  ['a header that is not fixed', { position: 'static' }, 1024],
  ['a narrow fixed box', {}, 400],
  ['a header without a color', { backgroundColor: 'transparent' }, 1024],
])('the page is dimmed behind the notch with %s', async (_, style, width) => {
  addHeader(style, width);

  open(addBackdrop());

  const color = over('rgb(0, 0, 0)', 40, PAGE);
  await expectColors(color, color);
});

test('a logo with a color of its own is not the color of the header', async () => {
  const header = addHeader();
  const logo = add({ backgroundColor: 'red' }, header);
  logo.getBoundingClientRect = () => new DOMRect(450, 0, 120, 60);
  hits.top = [logo, header];

  open(addBackdrop());

  await expectColors(
    over('rgb(0, 0, 0)', 40, NAVY),
    over('rgb(0, 0, 0)', 40, PAGE),
  );
});

test('an edge with only a gradient is left to Safari, and the other is dimmed', async () => {
  const gradient = {
    backgroundColor: 'transparent',
    backgroundImage: 'linear-gradient(red, blue)',
  };
  const header = addHeader();
  const footer = add({ position: 'fixed', ...gradient });
  footer.getBoundingClientRect = () => new DOMRect(0, 708, 1024, 60);
  hits.bottom = [footer];

  open(addBackdrop());

  await waitFor(() => expect(getEdges()).toEqual(['top']));

  expect(getColors()).toEqual([normalize(over('rgb(0, 0, 0)', 40, NAVY))]);

  // With a color under the gradient, Safari takes that.
  footer.style.backgroundColor = GREEN;
  Object.assign(header.style, gradient);

  await waitFor(() => expect(getEdges()).toEqual(['bottom']));

  expect(getColors()).toEqual([normalize(over('rgb(0, 0, 0)', 40, GREEN))]);
});

test.each([
  { name: 'is found', found: true },
  { name: 'is not found when it is hidden', isVisible: false },
  { name: 'is not found when it is not fixed', position: 'static' },
  { name: 'is not found further down', top: 300 },
  { name: 'is not found next to the screen', left: -1024 },
  { name: 'is not found when it is narrow', width: 400 },
  { name: 'is not found when it covers the whole page', height: 768 },
  { name: 'is not found when something on the page covers it', covered: true },
])(
  'a header that takes no clicks $name',
  async ({
    found = false,
    isVisible = true,
    position = 'fixed',
    left = 0,
    top = 0,
    width = 1024,
    height = 60,
    covered = false,
  }) => {
    const header = addHeader({ position, pointerEvents: 'none' });
    header.getBoundingClientRect = () => new DOMRect(left, top, width, height);
    header.checkVisibility = () => isVisible;
    // The hit test goes through it. When it is only covered, it is found
    // under what covers it.
    const cover = add({ backgroundColor: 'red' });
    cover.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 60);
    hits.top = covered ? [cover, header] : [];

    open(addBackdrop());

    await expectColors(
      over('rgb(0, 0, 0)', 40, found ? NAVY : PAGE),
      over('rgb(0, 0, 0)', 40, PAGE),
    );
  },
);

test('a gradient header that takes no clicks is left to Safari', async () => {
  addHeader({
    backgroundColor: 'transparent',
    backgroundImage: 'linear-gradient(red, blue)',
    pointerEvents: 'none',
  });
  hits.top = [];

  open(addBackdrop());

  await waitFor(() => expect(getEdges()).toEqual(['bottom']));
});

test('a long page is not read to its end', async () => {
  const list = add({});

  for (let i = 0; i < 1500; i++) {
    add({}, list);
  }
  const getStyle = vi.spyOn(window, 'getComputedStyle');

  open(addBackdrop());

  // Once for both edges, and two reads for the page color.
  expect(getStyle.mock.calls.length).toBeLessThan(1010);
});

test('the page color comes from html, then body, then the theme', async () => {
  document.documentElement.style.backgroundColor = 'transparent';
  document.body.style.backgroundColor = NAVY;

  open(addBackdrop());

  const navy = over('rgb(0, 0, 0)', 40, NAVY);
  await expectColors(navy, navy);

  document.body.style.backgroundColor = '';
  // A theme switch changes the style of html.
  document.documentElement.style.setProperty('--theme-color', 'red');

  const surface = over('rgb(0, 0, 0)', 40, 'var(--colors-surface)');
  await expectColors(surface, surface);
});

test('the bars follow a header that changes under a popup that is still', async () => {
  const wrapper = add({});
  const header = addHeader();
  wrapper.append(header);
  const page = over('rgb(0, 0, 0)', 40, PAGE);

  open(addBackdrop());

  await expectColors(over('rgb(0, 0, 0)', 40, NAVY), page);

  await frames(15);
  header.style.backgroundColor = GREEN;

  await expectColors(over('rgb(0, 0, 0)', 40, GREEN), page);

  // Hidden, but still as tall. The page is inert now, so the hit test does
  // not find what is there.
  await frames(15);
  hits.top = [];
  header.checkVisibility = () => false;
  wrapper.className = 'hide-header';

  await expectColors(page, page);

  await frames(15);
  header.checkVisibility = () => true;
  wrapper.className = '';

  await expectColors(over('rgb(0, 0, 0)', 40, GREEN), page);

  // Gone at the end of a slide.
  await frames(15);
  header.getBoundingClientRect = () => new DOMRect(0, -60, 1024, 60);
  fireEvent.transitionEnd(header);

  await expectColors(page, page);
});

test('the bars follow a header that is replaced under a popup that is still', async () => {
  const wrapper = add({});
  const header = addHeader();
  wrapper.append(header);
  const page = over('rgb(0, 0, 0)', 40, PAGE);

  open(addBackdrop());

  await expectColors(over('rgb(0, 0, 0)', 40, NAVY), page);

  await frames(15);
  const next = addHeader({ backgroundColor: GREEN });
  hits.top = [];
  header.replaceWith(next);

  await expectColors(over('rgb(0, 0, 0)', 40, GREEN), page);

  // The new one is followed too.
  await frames(15);
  next.style.backgroundColor = NAVY;

  await expectColors(over('rgb(0, 0, 0)', 40, NAVY), page);

  await frames(15);
  next.remove();

  await expectColors(page, page);
});

test('popups on top of each other dim more, in the place of the last one', async () => {
  addHeader();
  const first = addBackdrop();
  const second = addBackdrop();
  const once = over('rgb(0, 0, 0)', 40, NAVY);
  const page = over('rgb(0, 0, 0)', 40, PAGE);

  open(first);

  await expectColors(once, page);

  // The page is inert now, so the hit test finds nothing.
  hits.top = [];
  const close = open(second)!;

  await expectColors(
    over('rgb(0, 0, 0)', 40, once),
    over('rgb(0, 0, 0)', 40, page),
  );

  expect(getBars()[0].parentElement).toBe(second.parentElement);

  // Unmounted without a fade.
  close();
  second.parentElement!.remove();

  await expectColors(once, page);

  expect(getBars()[0].parentElement).toBe(first.parentElement);
});

test('a popup that opens again while it fades out keeps the bars', async () => {
  addHeader();
  const backdrop = addBackdrop();

  open(backdrop)!();
  open(backdrop);
  await frames(3);

  // Hidden for a moment, but not closed.
  backdrop.style.display = 'none';
  await frames(3);
  backdrop.style.display = 'block';

  await waitFor(() => expect(getBars()).toHaveLength(2));
});

test('there are no bars for a see-through backdrop', async () => {
  addHeader();
  const backdrop = addBackdrop();

  open(backdrop);

  await waitFor(() => expect(getBars()).toHaveLength(2));

  // Like an ActionSheet next to its button.
  backdrop.style.backgroundColor = 'transparent';

  await waitFor(() => expect(getBars()).toHaveLength(0));
});

test('a popup from the sidebar menu dims the bars of the menu', async () => {
  addHeader();
  const menuBars = ['top', 'bottom'].map((edge) => {
    const bar = add({ backgroundColor: 'rgb(200, 200, 200)' });
    bar.setAttribute('data-safari-bar', edge);
    bar.setAttribute('data-visible', '');
    return bar;
  });

  open(addBackdrop());

  const gray = over('rgb(0, 0, 0)', 40, 'rgb(200, 200, 200)');
  await expectColors(gray, gray);

  // The menu slides out under the popup.
  await frames(15);
  for (const bar of menuBars) {
    bar.style.backgroundColor = NAVY;
  }

  const navy = over('rgb(0, 0, 0)', 40, NAVY);
  await expectColors(navy, navy);
});

test.each([
  {
    name: 'a drawer goes up behind the notch, not under the toolbar',
    size: { offsetTop: 0, offsetWidth: 900, offsetHeight: 768 },
    top: true,
    bottom: false,
  },
  {
    name: 'a narrow drawer does not',
    size: { offsetTop: 0, offsetWidth: 400, offsetHeight: 768 },
    top: false,
    bottom: false,
  },
  {
    name: 'a sheet goes down under the toolbar',
    size: { offsetTop: 300, offsetWidth: 1024, offsetHeight: 468 },
    top: false,
    bottom: true,
  },
  {
    name: 'a dialog in the middle goes to no edge',
    size: { offsetTop: 4, offsetWidth: 1024, offsetHeight: 700 },
    top: false,
    bottom: false,
  },
])('$name', async ({ size, top, bottom }) => {
  addHeader();
  const backdrop = addBackdrop();
  const popup = add({ backgroundColor: GREEN });
  popup.id = 'popup';
  setSize(popup, size);
  backdrop.dataset.backdrop = 'popup';

  open(backdrop);

  const dimmedHeader = over('rgb(0, 0, 0)', 40, NAVY);
  const dimmedPage = over('rgb(0, 0, 0)', 40, PAGE);
  await expectColors(
    top ? over(GREEN, 100, dimmedHeader) : dimmedHeader,
    bottom ? over(GREEN, 100, dimmedPage) : dimmedPage,
  );
});

test('a see-through sheet is painted over the dimmed page', async () => {
  const backdrop = addBackdrop();
  const popup = add({ backgroundColor: 'rgba(0, 128, 0, 0.5)' });
  popup.id = 'popup';
  setSize(popup, { offsetTop: 300, offsetWidth: 1024, offsetHeight: 468 });
  backdrop.dataset.backdrop = 'popup';

  open(backdrop);

  await expectColors(
    over('rgb(0, 0, 0)', 40, PAGE),
    over(GREEN, 50, over('rgb(0, 0, 0)', 40, PAGE)),
  );

  backdrop.style.opacity = '0.5';

  await expectColors(
    over('rgb(0, 0, 0)', 20, PAGE),
    over(GREEN, 25, over('rgb(0, 0, 0)', 20, PAGE)),
  );
});

test('a sheet in a shadow root gives its color, and is followed', async () => {
  const root = add({}).attachShadow({ mode: 'open' });
  const portal = document.createElement('div');
  root.append(portal);
  const backdrop = add({ backgroundColor: DIM }, portal);
  const popup = add({ backgroundColor: GREEN }, portal);
  popup.id = 'popup';
  setSize(popup, { offsetTop: 300, offsetWidth: 1024, offsetHeight: 468 });
  backdrop.dataset.backdrop = 'popup';
  const page = normalize(over('rgb(0, 0, 0)', 40, PAGE));
  const getShadowColors = () =>
    [...portal.querySelectorAll<HTMLElement>('[data-safari-dim]')].map(
      (bar) => bar.style.backgroundColor,
    );

  const close = open(backdrop)!;

  await waitFor(() =>
    expect(getShadowColors()).toEqual([
      page,
      normalize(over(GREEN, 100, over('rgb(0, 0, 0)', 40, PAGE))),
    ]),
  );

  await frames(15);
  popup.style.backgroundColor = NAVY;

  await waitFor(() =>
    expect(getShadowColors()).toEqual([
      page,
      normalize(over(NAVY, 100, over('rgb(0, 0, 0)', 40, PAGE))),
    ]),
  );

  close();
  backdrop.style.display = 'none';

  await waitFor(() => expect(getShadowColors()).toEqual([]));
});

test('a sheet that gets narrower than the screen gives no color', async () => {
  const backdrop = addBackdrop();
  const popup = add({ backgroundColor: GREEN });
  popup.id = 'popup';
  setSize(popup, { offsetTop: 300, offsetWidth: 1024, offsetHeight: 468 });
  backdrop.dataset.backdrop = 'popup';

  open(backdrop);

  const page = over('rgb(0, 0, 0)', 40, PAGE);
  await expectColors(page, over(GREEN, 100, page));

  await frames(15);
  setSize(popup, { offsetWidth: 640 });
  window.dispatchEvent(new Event('resize'));

  await expectColors(page, page);
});

test('a sheet in a wrapper is followed when the keyboard moves it', async () => {
  const backdrop = addBackdrop();
  const wrapper = add({});
  const popup = add({ backgroundColor: GREEN }, wrapper);
  popup.id = 'popup';
  setSize(wrapper, { offsetTop: 300 });
  setSize(popup, {
    offsetTop: 0,
    offsetWidth: 1024,
    offsetHeight: 468,
    offsetParent: wrapper,
  });
  backdrop.dataset.backdrop = 'popup';

  open(backdrop);

  const page = over('rgb(0, 0, 0)', 40, PAGE);
  await expectColors(page, over(GREEN, 100, page));

  await frames(15);
  setSize(wrapper, { offsetTop: 0 });
  popup.style.setProperty('--sheet-inset', '300px');

  await expectColors(over(GREEN, 100, page), page);
});

test('other browsers, and browsers without a hit test, get no bars', async () => {
  addHeader();
  const vendor = vi.spyOn(navigator, 'vendor', 'get');
  vendor.mockReturnValue('Google Inc.');

  expect(open(addBackdrop())).toBeUndefined();

  vendor.mockRestore();
  Reflect.deleteProperty(document, 'elementsFromPoint');

  expect(open(addBackdrop())).toBeUndefined();

  await frames(3);

  expect(getBars()).toHaveLength(0);
});

test('a Modal has the bars only while it is open', async () => {
  const user = userEvent.setup();
  const header = addHeader();
  // Ariakit makes the page inert when the Modal opens. Then the hit test
  // does not find the header. jsdom has no `inert`, so Ariakit uses this.
  const isInert = () => header.style.pointerEvents === 'none';
  document.elementsFromPoint = (_, y) =>
    y === 4 && !isInert() ? [header] : [];

  function Page() {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        <Modal title="Edit" isOpen={isOpen} onDismiss={() => setIsOpen(false)}>
          Content
        </Modal>
      </>
    );
  }

  const { unmount } = render(<Page />);
  // No CSS in jsdom.
  const backdrop = document.querySelector<HTMLElement>('[data-backdrop]')!;
  backdrop.style.backgroundColor = DIM;
  await act(() => frames(3));

  expect(getBars()).toHaveLength(0);

  await user.click(screen.getByRole('button', { name: 'Open' }));

  await expectColors(
    over('rgb(0, 0, 0)', 40, NAVY),
    over('rgb(0, 0, 0)', 40, PAGE),
  );

  expect(isInert()).toBe(true);

  await user.keyboard('{Escape}');

  await waitFor(() => expect(getBars()).toHaveLength(0));

  await user.click(screen.getByRole('button', { name: 'Open' }));

  await waitFor(() => expect(getBars()).toHaveLength(2));

  unmount();

  await waitFor(() => expect(getBars()).toHaveLength(0));
});

test('stops polling when animations are finished or paused', async () => {
  addHeader();
  const backdrop = addBackdrop();
  Element.prototype.getAnimations = () => [
    { playState: 'finished', pending: false } as Animation,
    { playState: 'paused', pending: false } as Animation,
  ];

  open(backdrop);
  await frames(15);

  const getStyle = vi.spyOn(window, 'getComputedStyle');
  await frames(5);

  expect(getStyle).not.toHaveBeenCalled();
});

test('removes bars when a closed backdrop is detached after polling stopped', async () => {
  addHeader();
  const backdrop = addBackdrop();
  const close = open(backdrop)!;

  await waitFor(() => expect(getBars()).toHaveLength(2));

  close();
  // Wait past STILL_FRAMES while backdrop stays visible, so polling stops.
  await frames(15);

  expect(getBars()).toHaveLength(2);

  // Removing the backdrop without mutating its own attributes cleans up.
  backdrop.remove();

  await waitFor(() => expect(getBars()).toHaveLength(0));
});

test('reads scientific-notation alpha values', () => {
  expect(toSafariColor('rgba(0, 0, 0, 1e-5)', PAGE)).toBe(
    over('rgb(0, 0, 0)', 0, PAGE),
  );
  expect(toSafariColor('color(srgb 0 0 0 / 5e-1)', PAGE)).toBe(
    over('color(srgb 0 0 0)', 50, PAGE),
  );
});
