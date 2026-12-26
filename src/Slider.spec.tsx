import path from 'node:path';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { compile } from 'sass';
import { onTestFinished } from 'vitest';

import { Slider, useSliderState } from './Slider';

// userEvent cannot drag a range input, and its arrow keys do not move one
// in jsdom, so these tests use fireEvent.change.

const track = (slider: HTMLElement) => slider.style.getPropertyValue('--value');

test('<Slider defaultValue /> starts there and can be moved', () => {
  const onChange = vi.fn();
  render(<Slider aria-label="Volume" defaultValue={20} onChange={onChange} />);
  const slider = screen.getByRole('slider');

  expect(slider).toHaveValue('20');
  expect(track(slider)).toBe('20%');

  fireEvent.change(slider, { target: { value: '70' } });

  expect(slider).toHaveValue('70');
  expect(track(slider)).toBe('70%');
  expect(onChange).toHaveBeenCalledTimes(1);
});

test('<Slider /> without a value starts in the middle, like the native input', () => {
  render(<Slider aria-label="Volume" min={0} max={10} />);
  const slider = screen.getByRole('slider');

  expect(slider).toHaveValue('5');
  expect(track(slider)).toBe('50%');
});

test('<Slider value /> is controlled', () => {
  function Controlled() {
    const state = useSliderState(30);
    return <Slider aria-label="Volume" {...state} />;
  }
  render(<Controlled />);
  const slider = screen.getByRole('slider');

  expect(track(slider)).toBe('30%');

  fireEvent.change(slider, { target: { value: '40' } });

  expect(slider).toHaveValue('40');
  expect(track(slider)).toBe('40%');
});

test('<Slider value /> without onChange stays where it is', () => {
  render(<Slider aria-label="Volume" value={30} readOnly />);
  const slider = screen.getByRole('slider');

  fireEvent.change(slider, { target: { value: '80' } });

  expect(slider).toHaveValue('30');
});

test('Slider styles show a focus ring on the thumb in every browser', () => {
  // jsdom does not draw, so check the compiled CSS. Each thumb needs its own
  // rule: a browser drops a whole rule with a pseudo-element it does not know.
  const { css } = compile(path.join(__dirname, 'Slider.module.scss'));
  const rules = css.split('}').map((rule) => rule.replace(/\s+/g, ' '));

  for (const thumb of ['::-webkit-slider-thumb', '::-moz-range-thumb']) {
    const rule = rules.find((r) => r.includes(`:focus-visible${thumb} {`));

    expect(rule, thumb).toMatch(
      /^ *\.root\[type=range\]:focus-visible::\S+ \{ outline: solid var\(--focus-ring-width\) var\(--focus-ring-color\);/,
    );
  }
});

test('<Slider defaultValue /> goes back to it when its form is reset (#186)', async () => {
  const user = userEvent.setup();
  render(
    <>
      <form>
        <Slider aria-label="Volume" defaultValue={20} />
        <button type="reset">Reset</button>
      </form>
      <form>
        <button type="reset">Reset other</button>
      </form>
    </>,
  );
  const slider = screen.getByRole('slider');
  fireEvent.change(slider, { target: { value: '70' } });

  await user.click(screen.getByRole('button', { name: 'Reset other' }));

  expect(track(slider)).toBe('70%');

  await user.click(screen.getByRole('button', { name: 'Reset' }));

  expect(slider).toHaveValue('20');

  await waitFor(() => expect(track(slider)).toBe('20%'));
});

test('<Slider /> drops a pending form reset when it unmounts', () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { unmount } = render(
    <form>
      <Slider aria-label="Volume" defaultValue={20} />
    </form>,
  );
  const form = screen.getByRole('slider').closest('form')!;
  act(() => form.reset());

  expect(vi.getTimerCount()).toBe(1);

  unmount();

  expect(vi.getTimerCount()).toBe(0);
});

test('<Slider /> keeps the track between 0% and 100% (#186)', () => {
  const { rerender } = render(
    <Slider aria-label="Volume" value={5} min={5} max={5} readOnly />,
  );
  const slider = screen.getByRole('slider');

  expect(track(slider)).toBe('0%');

  rerender(<Slider aria-label="Volume" value={150} readOnly />);

  expect(track(slider)).toBe('100%');

  rerender(<Slider aria-label="Volume" value={-10} readOnly />);

  expect(track(slider)).toBe('0%');
});

test('<Slider /> track follows a defaultValue given later, until the slider is moved', () => {
  const { rerender } = render(<Slider aria-label="Volume" />);
  const slider = screen.getByRole('slider');

  expect(track(slider)).toBe('50%');

  rerender(<Slider aria-label="Volume" defaultValue={80} />);

  expect(slider).toHaveValue('80');
  expect(track(slider)).toBe('80%');

  fireEvent.change(slider, { target: { value: '30' } });
  rerender(<Slider aria-label="Volume" defaultValue={60} />);

  expect(slider).toHaveValue('30');
  expect(track(slider)).toBe('30%');
});

test('<Slider /> track follows a form reset in a shadow root', async () => {
  const user = userEvent.setup();
  const host = document.createElement('div');
  document.body.append(host);
  onTestFinished(() => host.remove());
  const container = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(container);
  render(
    <form>
      <Slider aria-label="Volume" defaultValue={20} />
      <button type="reset">Reset</button>
    </form>,
    { container },
  );
  const slider = container.querySelector('input')!;
  fireEvent.change(slider, { target: { value: '70' } });

  expect(track(slider)).toBe('70%');

  await user.click(container.querySelector('button')!);

  expect(slider).toHaveValue('20');

  await waitFor(() => expect(track(slider)).toBe('20%'));
});

// Browsers move the value when it does not fit any more. jsdom does not, so
// the test does it. `e2e/next/tests/slider.spec.ts` checks real browsers.
test.each([
  ['step', { step: 30 }, '90'],
  ['max', { max: 50 }, '45'],
  ['min', { min: 85 }, '95'],
])('without a value, the track follows a new %s', (_, props, moved) => {
  const { rerender } = render(<Slider aria-label="Speed" defaultValue={80} />);
  const slider = screen.getByRole<HTMLInputElement>('slider');
  slider.value = moved;

  rerender(<Slider aria-label="Speed" defaultValue={80} {...props} />);

  const { min = 0, max = 100 } = props as { min?: number; max?: number };
  const share = (Number(moved) - min) / (max - min);

  expect(parseFloat(track(slider))).toBeCloseTo(share * 100);
});
