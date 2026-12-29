import { fireEvent, render, screen } from '@testing-library/react';

import { MobileNavigationStack } from './MobileNavigationStack';
import { updateFadeTop } from './stackFadeTop';

interface Phone {
  standalone?: unknown;
  /** Of the web view. */
  size?: [width: number, height: number];
  /** How much lower the keyboard makes the window. */
  keyboard?: number;
  safeTop?: string;
  /** Where the view starts in the window. */
  top?: number;
  /** How far the keyboard has moved what shows. Null in an old browser. */
  moved?: number | null;
  /** In iOS a rect and `scrollY` then count from what the user sees. */
  countsFromSeen?: boolean;
  parent?: unknown;
}

// An iPhone with an app from the home screen, that starts under the status
// bar.
function setPhone({
  standalone = true,
  size: [width, height] = [390, 797],
  keyboard = 0,
  moved = 0,
  countsFromSeen = false,
  parent = window,
}: Phone = {}) {
  vi.stubGlobal('navigator', { standalone, maxTouchPoints: 5 });
  vi.stubGlobal('screen', { width: 390, height: 844 });
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height - keyboard);
  vi.stubGlobal('outerHeight', height);
  vi.stubGlobal(
    'visualViewport',
    moved === null ? undefined : { offsetTop: moved, pageTop: moved },
  );
  vi.stubGlobal('scrollY', countsFromSeen ? moved : 0);
  vi.stubGlobal('parent', parent);
}

function createView({ safeTop = '0px', top = 0 }: Phone = {}) {
  const view = document.createElement('div');
  view.style.setProperty('--MobileNavigationStack-safeTop', safeTop);
  view.getBoundingClientRect = () => new DOMRect(0, top, 390, 797);
  document.body.append(view);
  return view;
}

beforeEach(() => {
  // jsdom has none.
  vi.stubGlobal(
    'DOMRect',
    class {
      constructor(
        public x: number,
        public top: number,
      ) {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  // jsdom has none.
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  document.body.replaceChildren();
});

test.each<[string, Phone, boolean]>([
  ['an app under the status bar', {}, true],
  ['no visual viewport to ask', { moved: null }, true],
  ['a page that the keyboard makes lower', { keyboard: 300 }, true],
  ['a page that the keyboard makes lower than wide', { keyboard: 420 }, true],
  [
    'a page that the keyboard has moved',
    { keyboard: 300, moved: 300, top: 300 },
    true,
  ],
  [
    'a page that the keyboard has moved in iOS',
    { keyboard: 300, moved: 300, countsFromSeen: true, top: 0 },
    true,
  ],
  [
    'a stack that has moved out of sight in iOS',
    { keyboard: 300, moved: 300, countsFromSeen: true, top: -300 },
    false,
  ],
  [
    'a stack further down on a page that the keyboard has moved in iOS',
    { keyboard: 300, moved: 300, countsFromSeen: true, top: 300 },
    false,
  ],
  ['an iPad on its side, with its status bar', { size: [844, 366] }, true],
  ['a browser tab', { standalone: false }, false],
  ['an app on Android', { standalone: null }, false],
  ['a page that fills the screen', { size: [390, 844] }, false],
  ['an iPhone on its side', { size: [844, 390] }, false],
  [
    'an iPhone on its side, with a page that the keyboard makes lower',
    { size: [844, 390], keyboard: 200 },
    false,
  ],
  [
    'an iPhone on its side, with a page that the keyboard has moved',
    { size: [844, 390], keyboard: 200, moved: 200, top: 200 },
    false,
  ],
  ['a page that goes under the status bar', { safeTop: '47px' }, false],
  ['a stack further down on the page', { top: 60 }, false],
  ['a stack that is scrolled up', { top: -60 }, false],
  ['a frame', { parent: {} }, false],
])('%s', (_, phone, expected) => {
  setPhone(phone);
  const view = createView(phone);

  updateFadeTop(view);

  expect(view.hasAttribute('data-fade-top')).toBe(expected);
});

test('a view in a frame, rendered from the outside', () => {
  setPhone();
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const view = createView();
  frame.contentDocument!.body.append(view);

  updateFadeTop(view);

  expect(view.hasAttribute('data-fade-top')).toBe(false);
});

test('looks again for each move, as the phone can turn', () => {
  setPhone();
  const view = createView();

  updateFadeTop(view);

  expect(view).toHaveAttribute('data-fade-top');

  setPhone({ size: [844, 390] });
  updateFadeTop(view);

  expect(view).not.toHaveAttribute('data-fade-top');
});

const views = [
  { key: 'list', content: 'List' },
  { key: 'detail', content: 'Detail' },
];

const panelOf = (text: string) => screen.getByText(text).parentElement!;

test('a slide marks both pages', () => {
  setPhone();
  const { rerender } = render(
    <MobileNavigationStack views={views.slice(0, 1)} onBack={() => {}} />,
  );

  expect(panelOf('List')).not.toHaveAttribute('data-fade-top');

  rerender(<MobileNavigationStack views={views} onBack={() => {}} />);

  expect(panelOf('List')).toHaveAttribute('data-fade-top');
  expect(panelOf('Detail')).toHaveAttribute('data-fade-top');
});

test('a slide that starts during another one looks again at all pages', () => {
  setPhone();
  let top = 60;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, top, 390, 797),
  );
  // The slide of the page never ends.
  Object.defineProperty(Element.prototype, 'getAnimations', {
    configurable: true,
    value: () => [
      { transitionProperty: 'transform', finished: new Promise(() => {}) },
    ],
  });
  const { rerender } = render(
    <MobileNavigationStack views={views.slice(0, 1)} onBack={() => {}} />,
  );

  rerender(<MobileNavigationStack views={views} onBack={() => {}} />);

  expect(panelOf('Detail')).toHaveAttribute('data-slide', 'push');
  expect(panelOf('Detail')).not.toHaveAttribute('data-fade-top');

  // Like when the app has no header over the next page.
  top = 0;
  rerender(
    <MobileNavigationStack
      views={[...views, { key: 'chat', content: 'Chat' }]}
      onBack={() => {}}
    />,
  );

  for (const text of ['List', 'Detail', 'Chat']) {
    expect(panelOf(text)).toHaveAttribute('data-fade-top');
  }
});

test('a swipe back marks both pages, also when none has slid', () => {
  setPhone();
  render(<MobileNavigationStack views={views} onBack={() => {}} swipeBack />);

  expect(panelOf('List')).not.toHaveAttribute('data-fade-top');

  fireEvent.pointerDown(screen.getByText('Detail'), {
    clientX: 2,
    clientY: 300,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
  });

  expect(panelOf('List')).toHaveAttribute('data-fade-top');
  expect(panelOf('Detail')).toHaveAttribute('data-fade-top');
});
