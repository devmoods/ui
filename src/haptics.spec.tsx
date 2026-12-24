import { act, render } from '@testing-library/react';

import { type HapticHandler, HapticsProvider, useHaptic } from './haptics';

let tick!: HapticHandler;
function Probe() {
  tick = useHaptic();
  return null;
}

afterEach(() => {
  // @ts-expect-error clean up the stub
  delete navigator.vibrate;
});

test('without a provider, it vibrates shorter for a selection than an impact', () => {
  navigator.vibrate = vi.fn();
  render(<Probe />);

  act(() => tick('selection'));
  act(() => tick('impact'));

  expect(vi.mocked(navigator.vibrate).mock.calls).toEqual([[4], [8]]);
});

test('the nearest provider gets the kind, and the web fallback is not used', () => {
  navigator.vibrate = vi.fn();
  const outer = vi.fn();
  const inner = vi.fn();
  render(
    <HapticsProvider haptic={outer}>
      <HapticsProvider haptic={inner}>
        <Probe />
      </HapticsProvider>
    </HapticsProvider>,
  );

  act(() => tick('selection'));

  expect(inner).toHaveBeenCalledExactlyOnceWith('selection');
  expect(outer).not.toHaveBeenCalled();
  expect(navigator.vibrate).not.toHaveBeenCalled();
});

test('without vibrate, it toggles a hidden native switch, once in the page', () => {
  render(<Probe />);

  act(() => tick('selection'));
  act(() => tick('impact'));

  const switches = document.querySelectorAll<HTMLInputElement>(
    'label[hidden] > input[switch]',
  );

  expect(switches).toHaveLength(1);
  // Toggled twice.
  expect(switches[0].checked).toBe(false);
});

test('does not throw when called without document.body', () => {
  render(<Probe />);
  document.querySelector('label[hidden]')?.remove();
  const originalBody = document.body;
  Object.defineProperty(document, 'body', {
    configurable: true,
    value: null,
  });
  try {
    expect(() => tick('selection')).not.toThrow();
  } finally {
    Object.defineProperty(document, 'body', {
      configurable: true,
      value: originalBody,
    });
  }
});
