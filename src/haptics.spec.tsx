import { act, render } from '@testing-library/react';
import { onTestFinished } from 'vitest';

import { type HapticHandler, HapticsProvider, useHaptic } from './haptics';

let tick!: HapticHandler;
function Probe() {
  tick = useHaptic();
  return null;
}

afterEach(() => {
  // @ts-expect-error clean up the stub
  delete navigator.vibrate;
  document.querySelector('label[hidden]')?.remove();
});

test('without a provider, it vibrates shorter for a selection than an impact', () => {
  navigator.vibrate = vi.fn();
  render(<Probe />);

  act(() => tick('selection'));
  act(() => tick('impact'));

  expect(vi.mocked(navigator.vibrate).mock.calls).toEqual([[4], [8]]);
});

test('success and error vibrate in patterns of their own', () => {
  navigator.vibrate = vi.fn();
  render(<Probe />);

  act(() => tick('success'));
  act(() => tick('error'));

  const [[success], [error]] = vi.mocked(navigator.vibrate).mock.calls;

  // On, off, on: two pulses, and three for an error.
  expect(success).toHaveLength(3);
  expect(error).toHaveLength(5);
});

test('without vibrate, success ticks twice and an error three times', () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  render(<Probe />);
  const click = vi.spyOn(HTMLElement.prototype, 'click');
  onTestFinished(() => click.mockRestore());

  tick('success');

  // The first one at once, while the browser still allows it.
  expect(click).toHaveBeenCalledTimes(1);

  vi.runAllTimers();

  expect(click).toHaveBeenCalledTimes(2);

  tick('error');
  vi.runAllTimers();

  expect(click).toHaveBeenCalledTimes(5);
});

test('a handler from before success and error still compiles', () => {
  const kinds: string[] = [];
  const old = (kind: 'selection' | 'impact') => {
    kinds.push(kind);
  };

  const withoutArguments = () => {
    kinds.push('any');
  };
  const asVariable: HapticHandler = old;

  render(
    <>
      <HapticsProvider haptic={withoutArguments} />
      <HapticsProvider haptic={asVariable} />
      <HapticsProvider haptic={old}>
        <Probe />
      </HapticsProvider>
    </>,
  );
  const fromHook: (kind: 'selection' | 'impact') => void = tick;
  fromHook('impact');

  expect(kinds).toEqual(['impact']);

  // @ts-expect-error not a kind
  tick('typo');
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
