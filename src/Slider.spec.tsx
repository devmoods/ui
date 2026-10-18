import { fireEvent, render, screen } from '@testing-library/react';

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
