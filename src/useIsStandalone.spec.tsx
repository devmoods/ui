import { act, render, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { useIsStandalone } from './index';

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  vi.unstubAllGlobals();
});

function mockDisplayMode(matches: boolean) {
  const media = Object.assign(new EventTarget(), { matches });
  window.matchMedia = vi.fn(() => media as MediaQueryList);
  return media;
}

test('follows the standalone display mode and stops listening on unmount', () => {
  const media = mockDisplayMode(false);
  const listen = vi.spyOn(media, 'addEventListener');
  const remove = vi.spyOn(media, 'removeEventListener');

  const { result, unmount } = renderHook(useIsStandalone);

  expect(window.matchMedia).toHaveBeenCalledWith('(display-mode: standalone)');
  expect(result.current).toBe(false);

  for (const matches of [true, false]) {
    media.matches = matches;
    act(() => {
      media.dispatchEvent(new Event('change'));
    });

    expect(result.current).toBe(matches);
  }

  unmount();

  expect(listen).toHaveBeenCalledTimes(1);
  expect(remove).toHaveBeenCalledWith('change', listen.mock.calls[0][1]);
});

test('accepts only the boolean true for the iOS home screen flag', () => {
  vi.stubGlobal('navigator', { standalone: 'false' });
  const { result, rerender } = renderHook(useIsStandalone);

  expect(result.current).toBe(false);

  Object.assign(navigator, { standalone: true });
  rerender();

  expect(result.current).toBe(true);
});

test('works without matchMedia and still checks the iOS flag', () => {
  Object.assign(window, { matchMedia: undefined });

  expect(renderHook(useIsStandalone).result.current).toBe(false);

  vi.stubGlobal('navigator', { standalone: true });

  expect(renderHook(useIsStandalone).result.current).toBe(true);
});

test('renders false on the server and hydrates into standalone mode', () => {
  function Mode() {
    return <output>{useIsStandalone() ? 'standalone' : 'browser'}</output>;
  }

  mockDisplayMode(true);
  const container = document.createElement('div');
  container.innerHTML = renderToString(<Mode />);

  expect(container).toHaveTextContent('browser');

  const onRecoverableError = vi.fn();
  render(<Mode />, { container, hydrate: true, onRecoverableError });

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container).toHaveTextContent('standalone');
});
