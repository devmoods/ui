import { isIosHomeScreen } from './index';

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([
  ['an app on the home screen', { standalone: true, maxTouchPoints: 5 }, true],
  ['a tab in Safari', { standalone: false, maxTouchPoints: 5 }, false],
  [
    'an app in the Dock of a Mac',
    { standalone: true, maxTouchPoints: 0 },
    false,
  ],
  ['an app on Android', { maxTouchPoints: 5 }, false],
  ['something else', { standalone: 'true', maxTouchPoints: 5 }, false],
])('%s', (_, navigator, expected) => {
  vi.stubGlobal('navigator', navigator);

  expect(isIosHomeScreen()).toBe(expected);
});
